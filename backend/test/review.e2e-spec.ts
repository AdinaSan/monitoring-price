import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import {
  BotOutboxType,
  MarketStatus,
  RowEventAction,
  RowStatus,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  basketItems,
  botOutbox,
  rowEvents,
  taskRows,
  tasks,
  users,
} from '../src/database/schema';
import {
  BulkAcceptResultSchema,
  ReviewRowStateSchema,
} from '../src/modules/review/dto/review-actions.dto';
import {
  ReviewRowListSchema,
  ReviewStoreListSchema,
} from '../src/modules/review/dto/review-views.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { seedAppRowsFixture } from './fixtures/app-rows-fixture';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const REVIEW = '/api/v1/admin/review/stores';
const ROWS = '/api/v1/admin/rows';
const OPERATOR_TELEGRAM_ID = 700_300_500;
/** Цена Korzinka на кефир, сум: офис видит её рядом с ценой конкурента. */
const OUR_KEFIR_PRICE = 9_500;

describe('Review and approval (BE-5.01…5.06, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let manager: string;
  let approver: string;
  let superadmin: string;
  let waveId: string;
  let taskId: string;
  const http = () => request(ctx.app.getHttpServer());
  const post = (cookie: string, path: string, body: object = {}) =>
    http().post(path).set(HttpHeader.Cookie, cookie).send(body);
  const store = async () => {
    const res = await http()
      .get(REVIEW)
      .query({ wave_id: waveId })
      .set(HttpHeader.Cookie, manager)
      .expect(HttpStatus.OK);
    const [item] = ReviewStoreListSchema.parse(res.body).items;
    if (item === undefined) throw new Error('no market in review');
    return item;
  };
  const rows = async () => {
    const res = await http()
      .get(`${REVIEW}/${taskId}/rows`)
      .set(HttpHeader.Cookie, manager)
      .expect(HttpStatus.OK);
    return ReviewRowListSchema.parse(res.body).items;
  };
  const rowBy = async (status: RowStatus, price: number | null) => {
    const found = (await rows()).find(
      (row) => row.status === status && row.shelf_price === price,
    );
    if (found === undefined)
      throw new Error(`no ${status} row at ${String(price)}`);
    return found;
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    manager = await loginAs(ctx.app, LOGINS.manager);
    approver = await loginAs(ctx.app, LOGINS.approver);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    const fx = await seedAppRowsFixture(ctx);
    await ctx.database.db
      .update(users)
      .set({ telegramId: OPERATOR_TELEGRAM_ID })
      .where(eq(users.id, fx.operators.a));
    const [collected] = await ctx.database.db
      .select({ id: tasks.id, waveId: tasks.waveId })
      .from(tasks)
      .where(eq(tasks.status, MarketStatus.Collected));
    taskId = collected?.id ?? '';
    waveId = collected?.waveId ?? '';
  }, DB_TEST_TIMEOUT_MS);

  /** Неотмеченные SKU маркета → «Актуально»: цель выполнена полностью (Q-51). */
  const markRemainingActual = () =>
    ctx.database.db
      .update(taskRows)
      .set({ status: RowStatus.Actual })
      .where(
        and(
          eq(taskRows.taskId, taskId),
          eq(taskRows.status, RowStatus.NotMarked),
        ),
      );

  it('unmarked SKU no longer block the market by themselves (Q-68)', async () => {
    const item = await store();
    expect(item.rows.not_marked).toBeGreaterThan(0);
    expect(item.send_block).not.toBe('rows_not_marked');
    await markRemainingActual();
  });

  it('lists the collected market with row counts and the deviation from the last price', async () => {
    const item = await store();
    expect(item).toMatchObject({
      task_id: taskId,
      status: MarketStatus.Collected,
      send_block: null,
      approve_block: 'not_sent',
    });
    const kefir = await rowBy(RowStatus.Entered, 9_000);
    expect(kefir).toMatchObject({
      previous_price: 8_000,
      deviation_percent: 12.5,
    });
    // Наша цена — та, с которой строка сравнивается: офис видит её рядом с ценой конкурента.
    expect(kefir.our_price).toBeNull();
    const { db } = ctx.database;
    const [line] = await db
      .select({ itemId: taskRows.basketItemId })
      .from(taskRows)
      .where(eq(taskRows.id, kefir.id));
    await db
      .update(basketItems)
      .set({ ourPrice: OUR_KEFIR_PRICE })
      .where(eq(basketItems.id, line?.itemId ?? ''));
    expect((await rowBy(RowStatus.Entered, 9_000)).our_price).toBe(
      OUR_KEFIR_PRICE,
    );
  });

  it('accepts with a price fix (edit + accept in history); a stale version is 409', async () => {
    const kefir = await rowBy(RowStatus.Entered, 9_000);
    const stale = await post(superadmin, `${ROWS}/${kefir.id}/accept`, {
      version: kefir.version + 1,
    }).expect(HttpStatus.CONFLICT);
    expect(stale.body).toMatchObject({
      code: ErrorCode.ROW_VERSION_CONFLICT,
      details: { row: { id: kefir.id, version: kefir.version } },
    });
    const accepted = ReviewRowStateSchema.parse(
      (
        await post(superadmin, `${ROWS}/${kefir.id}/accept`, {
          version: kefir.version,
          shelf_price: 9_100,
          comment: 'По фото 9 100',
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(accepted).toMatchObject({
      status: RowStatus.OfficeChecked,
      shelf_price: 9_100,
      version: kefir.version + 1,
    });
    const history = await ctx.database.db
      .select({ action: rowEvents.action })
      .from(rowEvents)
      .where(eq(rowEvents.rowId, kefir.id));
    expect(history.map((event) => event.action)).toEqual([
      RowEventAction.Edit,
      RowEventAction.Accept,
    ]);
  });

  it('returns an accepted row: market goes to rework, the operator gets a bot message', async () => {
    const milk = await rowBy(RowStatus.OfficeChecked, 14_500);
    await post(manager, `${ROWS}/${milk.id}/return`, {
      version: milk.version,
      reason: 'other',
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const returned = ReviewRowStateSchema.parse(
      (
        await post(manager, `${ROWS}/${milk.id}/return`, {
          version: milk.version,
          reason: 'price',
          comment: 'Уточните цену',
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(returned.status).toBe(RowStatus.Rework);
    expect((await store()).status).toBe(MarketStatus.Rework);
    const [event] = await ctx.database.db
      .select({ reason: rowEvents.reason })
      .from(rowEvents)
      .where(
        and(
          eq(rowEvents.rowId, milk.id),
          eq(rowEvents.action, RowEventAction.Return),
        ),
      );
    expect(event?.reason).toBe('price');
    const outbox = await ctx.database.db
      .select({ type: botOutbox.type, payload: botOutbox.payload })
      .from(botOutbox)
      .where(eq(botOutbox.type, BotOutboxType.RowsReturned));
    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.payload).toMatchObject({ task_id: taskId, count: 1 });
  });

  it('cannot send while rows are in rework; accepting the last one restores «collected»', async () => {
    const before = await store();
    const blocked = await post(
      manager,
      `${REVIEW}/${taskId}/send-to-approval`,
      {
        version: before.version,
      },
    ).expect(HttpStatus.CONFLICT);
    expect(blocked.body).toMatchObject({
      details: { reason: 'not_collected' },
    });

    const milk = await rowBy(RowStatus.Rework, 14_500);
    const bulk = BulkAcceptResultSchema.parse(
      (
        await post(manager, `${ROWS}/accept-bulk`, {
          items: [
            { row_id: milk.id, version: milk.version },
            { row_id: milk.id, version: milk.version },
          ],
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(bulk.results.map((result) => result.outcome)).toEqual([
      'accepted',
      'conflict',
    ]);
    expect((await store()).status).toBe(MarketStatus.Collected);
  });

  it('a market with unmarked SKU is sent only with the office consent (Q-68)', async () => {
    const { db } = ctx.database;
    const [row] = await db
      .select({ id: taskRows.id, status: taskRows.status })
      .from(taskRows)
      .where(
        and(eq(taskRows.taskId, taskId), eq(taskRows.status, RowStatus.Actual)),
      )
      .limit(1);
    if (!row) throw new Error('No row to unmark');
    await db
      .update(taskRows)
      .set({ status: RowStatus.NotMarked })
      .where(eq(taskRows.id, row.id));
    const item = await store();
    expect(item.send_block).toBeNull();
    expect(item.rows.not_marked).toBe(1);
    const refused = await post(
      manager,
      `${REVIEW}/${taskId}/send-to-approval`,
      {
        version: item.version,
      },
    ).expect(HttpStatus.CONFLICT);
    expect(refused.body).toMatchObject({
      details: { reason: 'rows_not_marked', not_marked: 1 },
    });
    expect((await store()).send_block).toBeNull();
  });

  it('sends to approval; rows are then frozen; thanks still works', async () => {
    const { version } = await store();
    await post(manager, `${REVIEW}/${taskId}/send-to-approval`, {
      version,
      accept_not_marked: true,
    }).expect(HttpStatus.NO_CONTENT);
    const kefir = await rowBy(RowStatus.OfficeChecked, 9_100);
    const frozen = await post(manager, `${ROWS}/${kefir.id}/return`, {
      version: kefir.version,
      reason: 'photo',
    }).expect(HttpStatus.CONFLICT);
    expect(frozen.body).toMatchObject({
      details: { reason: 'market_sent_to_approval' },
    });
    await post(manager, `${ROWS}/${kefir.id}/thanks`, {}).expect(HttpStatus.OK);
  });

  it('approval: a manager cannot; the superadmin may approve what they reviewed themselves (Q-62)', async () => {
    const { version } = await store();
    await post(manager, `${REVIEW}/${taskId}/approve`, { version }).expect(
      HttpStatus.FORBIDDEN,
    );
    await post(approver, `${REVIEW}/${taskId}/approve`, {
      version: version + 5,
    }).expect(HttpStatus.CONFLICT);
    // Суперадмин сам проверял строки этого маркета: правило четырёх глаз на него не действует.
    await post(superadmin, `${REVIEW}/${taskId}/approve`, { version }).expect(
      HttpStatus.NO_CONTENT,
    );
    expect((await store()).status).toBe(MarketStatus.Approved);
    const [row] = await ctx.database.db
      .select({ status: taskRows.status })
      .from(taskRows)
      .where(eq(taskRows.taskId, taskId))
      .limit(1);
    expect(row).toBeDefined();
  });
});
