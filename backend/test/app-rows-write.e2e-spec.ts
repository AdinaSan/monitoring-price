import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { MarketStatus, RowStatus, RowWarning } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { taskLocks, tasks } from '../src/database/schema';
import { AppRowSchema } from '../src/modules/app-rows/dto/app-row.dto';
import { MarkActualResultSchema } from '../src/modules/app-rows/dto/mark-actual.dto';
import { TaskRowsResponseSchema } from '../src/modules/app-rows/dto/task-rows.dto';
import { RowHistorySchema } from '../src/modules/row-history/dto/row-history.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  type AppRowsClient,
  appRowsClient,
  insertLock,
  LOCK_TIMEOUT_MINUTES,
  operatorToken,
} from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const ACTIVITY_GAP_MINUTES = 30;
const errorCode = (body: unknown) => ErrorResponseSchema.parse(body).code;

describe('Mini App rows: save, «Актуально», history (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let a: AppRowsClient;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    a = appRowsClient(ctx.app, await operatorToken(ctx, fx.operators.a));
    await insertLock(ctx, fx.task.id, fx.operators.a);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  const rowOf = async (rowId: string) => {
    const list = TaskRowsResponseSchema.parse(
      (await a.list(fx.task.id).expect(HttpStatus.OK)).body,
    );
    const row = list.rows.find((item) => item.id === rowId);
    if (!row) throw new Error(`row ${rowId} not in list`);
    return row;
  };

  it('requires an Idempotency-Key', async () => {
    const res = await a
      .patch(
        fx.rows.milk,
        { version: 1, availability: 'in', shelf_price: 1 },
        null,
      )
      .expect(HttpStatus.BAD_REQUEST);
    expect(errorCode(res.body)).toBe(ErrorCode.IDEMPOTENCY_KEY_MISSING);
  });

  it('rejects «Есть» without a price and regular < shelf', async () => {
    const milk = await rowOf(fx.rows.milk);
    await a
      .patch(fx.rows.milk, { version: milk.version, availability: 'in' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await a
      .patch(fx.rows.milk, {
        version: milk.version,
        availability: 'in',
        shelf_price: 15_000,
        regular_price: 14_000,
      })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('price ×10 → «Внимание» with both warnings, lock prolonged, market in progress', async () => {
    const milk = await rowOf(fx.rows.milk);
    ctx.clock.advance(ACTIVITY_GAP_MINUTES * MS_PER_MINUTE);
    const res = await a
      .patch(fx.rows.milk, {
        version: milk.version,
        availability: 'in',
        shelf_price: 145_000,
      })
      .expect(HttpStatus.OK);
    const row = AppRowSchema.parse(res.body);
    expect(row.status).toBe(RowStatus.Attention);
    expect(row.warnings).toEqual(
      expect.arrayContaining([RowWarning.PriceDeviation, RowWarning.ExtraZero]),
    );
    expect(row.photo_requested).toBe(true);
    expect(row.version).toBe(milk.version + 1);

    const [lock] = await ctx.database.db
      .select()
      .from(taskLocks)
      .where(eq(taskLocks.taskId, fx.task.id));
    expect(lock?.expiresAt.getTime()).toBe(
      ctx.clock.now().getTime() + LOCK_TIMEOUT_MINUTES * MS_PER_MINUTE,
    );
    const [task] = await ctx.database.db
      .select()
      .from(tasks)
      .where(eq(tasks.id, fx.task.id));
    expect(task?.status).toBe(MarketStatus.InProgress);
  });

  it('a normal price within the threshold → «Внесено» without warnings', async () => {
    const bread = await rowOf(fx.rows.bread);
    const row = AppRowSchema.parse(
      (
        await a
          .patch(fx.rows.bread, {
            version: bread.version,
            availability: 'in',
            shelf_price: 5_200,
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(row.status).toBe(RowStatus.Entered);
    expect(row.warnings).toEqual([]);
  });

  it('stale version → 409 with the fresh row', async () => {
    const res = await a
      .patch(fx.rows.milk, { version: 1, availability: 'oos' })
      .expect(HttpStatus.CONFLICT);
    expect(errorCode(res.body)).toBe(ErrorCode.ROW_VERSION_CONFLICT);
    const details: unknown = ErrorResponseSchema.parse(res.body).details;
    expect(JSON.stringify(details)).toContain(fx.rows.milk);
  });

  it('«Проверено офисом» cannot be changed', async () => {
    const checked = await rowOf(fx.rows.checked);
    const res = await a
      .patch(fx.rows.checked, {
        version: checked.version,
        availability: 'in',
        shelf_price: 21_000,
      })
      .expect(HttpStatus.CONFLICT);
    expect(errorCode(res.body)).toBe(ErrorCode.ROW_LOCKED_BY_OFFICE);
  });

  it('replays the same key and body, rejects the same key with another body', async () => {
    const kefir = await rowOf(fx.rows.kefir);
    const key = randomUUID();
    const body = { version: kefir.version, availability: 'oos' };
    const first = await a.patch(fx.rows.kefir, body, key).expect(HttpStatus.OK);
    const replay = await a
      .patch(fx.rows.kefir, body, key)
      .expect(HttpStatus.OK);
    expect(replay.body).toEqual(first.body);
    const reused = await a
      .patch(fx.rows.kefir, { ...body, comment: 'другое' }, key)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorCode(reused.body)).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED);
  });

  it('«Актуально» for ids skips rows without a previous price', async () => {
    const result = MarkActualResultSchema.parse(
      (
        await a
          .actual({ task_id: fx.task.id, row_ids: [fx.rows.salt] })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(result.updated).toEqual([]);
    expect(result.skipped).toEqual([
      { id: fx.rows.salt, reason: 'no_previous_price' },
    ]);
  });

  it('«Остальные N в категории — актуальны» marks only not-marked rows', async () => {
    const kefir = await rowOf(fx.rows.kefir);
    await a
      .patch(fx.rows.kefir, {
        version: kefir.version,
        availability: 'in',
        shelf_price: 8_100,
      })
      .expect(HttpStatus.OK);
    const result = MarkActualResultSchema.parse(
      (
        await a
          .actual({
            task_id: fx.task.id,
            category_id: fx.categoryIds.bread,
            only_not_marked: true,
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(result.updated).toEqual([]);
    expect(result.skipped.map((s) => s.id)).toEqual([fx.rows.salt]);

    const dairy = MarkActualResultSchema.parse(
      (
        await a
          .actual({ task_id: fx.task.id, row_ids: [fx.rows.kefir] })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(dairy.updated.map((u) => u.status)).toEqual([RowStatus.Actual]);
    const row = await rowOf(fx.rows.kefir);
    expect(row.shelf_price).toBe(8_000);
  });

  it('writes the row history, visible to the office in its region', async () => {
    const cookie = await loginAs(ctx.app, LOGINS.manager);
    const res = await request(ctx.app.getHttpServer())
      .get(`/api/v1/admin/rows/${fx.rows.milk}/history`)
      .set(HttpHeader.Cookie, cookie)
      .expect(HttpStatus.OK);
    const history = RowHistorySchema.parse(res.body);
    expect(history.items.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(history)).not.toMatch(/purchase|sales_volume/);
  });
});
