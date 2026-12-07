import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import {
  ChangeSource,
  LockReleaseReason,
  RowAvailability,
  RowEventAction,
  RowStatus,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { rowEvents, taskLocks, taskRows } from '../src/database/schema';
import { SyncConflictReason } from '../src/modules/app-rows/domain/offline-conflict';
import {
  type SyncRowItem,
  SyncItemStatus,
  SyncRowsResponseSchema,
} from '../src/modules/app-rows/dto/offline-sync.dto';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import { APP_API, appRowsClient, operatorToken } from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';

/** Дольше `lock_timeout_minutes` (180 в сиде): блокировка истекла без связи. */
const OFFLINE_MINUTES = 240;
const LOCK_MINUTES = 60;

describe('Mini App: offline sync (BE-4.06, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let token: string;

  const item = (
    rowId: string,
    shelfPrice: number,
    version = 1,
    key: string = randomUUID(),
  ): SyncRowItem => ({
    key,
    row_id: rowId,
    saved_at: ctx.clock.now().toISOString(),
    change: {
      version,
      availability: RowAvailability.InStock,
      shelf_price: shelfPrice,
    },
  });

  const sync = async (items: SyncRowItem[]) =>
    SyncRowsResponseSchema.parse(
      (
        await request(ctx.app.getHttpServer())
          .post(`${APP_API}/sync/rows`)
          .set(HttpHeader.Authorization, `Bearer ${token}`)
          .send({ items })
          .expect(HttpStatus.OK)
      ).body,
    ).results;

  const rowOf = async (rowId: string) => {
    const [row] = await ctx.database.db
      .select()
      .from(taskRows)
      .where(eq(taskRows.id, rowId));
    return row;
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    token = await operatorToken(ctx, fx.operators.a);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('rejects rows of a market I never took', async () => {
    const [result] = await sync([item(fx.freeTaskRowId, 10_000)]);
    expect(result).toMatchObject({
      status: SyncItemStatus.Rejected,
      error: { code: ErrorCode.TASK_NOT_LOCKED_BY_YOU },
    });
  });

  it('with my lock: applies the queue once, a replayed batch or a lost PATCH response makes no duplicates', async () => {
    await request(ctx.app.getHttpServer())
      .post(`${APP_API}/tasks/${fx.task.id}/take`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send({})
      .expect(HttpStatus.OK);

    const patchKey = randomUUID();
    await appRowsClient(ctx.app, token)
      .patch(
        fx.rows.bread,
        {
          version: 1,
          availability: RowAvailability.InStock,
          shelf_price: 6_000,
        },
        patchKey,
      )
      .expect(HttpStatus.OK);

    const batch = [
      item(fx.rows.milk, 14_500),
      item(fx.rows.bread, 6_000, 1, patchKey),
      item(fx.rows.checked, 21_000),
    ];
    const first = await sync(batch);
    expect(first.map((result) => result.status)).toEqual([
      SyncItemStatus.Applied,
      SyncItemStatus.Applied,
      SyncItemStatus.Conflict,
    ]);
    expect(first[0]?.row).toMatchObject({ version: 2, shelf_price: 14_500 });
    expect(first[1]?.row?.version).toBe(2);
    expect(first[2]).toMatchObject({
      conflict_reason: SyncConflictReason.OfficeChecked,
      marked: false,
    });

    const replay = await sync(batch.slice(0, 2));
    expect(replay.map((result) => result.row?.version)).toEqual([2, 2]);
    expect((await rowOf(fx.rows.milk))?.version).toBe(2);

    const history = await ctx.database.db
      .select()
      .from(rowEvents)
      .where(eq(rowEvents.rowId, fx.rows.milk));
    expect(history).toHaveLength(1);
    expect(history[0]?.source).toBe(ChangeSource.OfflineSync);
  });

  it('lock expired offline, market still free: the entry is applied with the phone time', async () => {
    ctx.clock.advance(LOCK_MINUTES * MS_PER_MINUTE);
    const offline = item(fx.rows.kefir, 9_800);
    ctx.clock.advance(OFFLINE_MINUTES * MS_PER_MINUTE);

    const [result] = await sync([offline]);
    expect(result).toMatchObject({
      status: SyncItemStatus.Applied,
      row: { version: 2, editable: false, status: RowStatus.Entered },
    });
    expect((await rowOf(fx.rows.kefir))?.enteredAt?.toISOString()).toBe(
      offline.saved_at,
    );
  });

  it('lock expired and the office changed the row: office wins, the row is marked, values kept in history', async () => {
    await ctx.database.db
      .update(taskRows)
      .set({ shelfPrice: 3_000, version: 2, status: RowStatus.Entered })
      .where(eq(taskRows.id, fx.rows.salt));

    const [result] = await sync([item(fx.rows.salt, 3_500)]);
    expect(result).toMatchObject({
      status: SyncItemStatus.Conflict,
      conflict_reason: SyncConflictReason.RowChanged,
      marked: true,
      row: { shelf_price: 3_000, version: 2 },
    });
    const row = await rowOf(fx.rows.salt);
    expect(row?.offlineConflictAt).not.toBeNull();
    expect(row?.version).toBe(2);
    const [event] = await ctx.database.db
      .select()
      .from(rowEvents)
      .where(
        and(
          eq(rowEvents.rowId, fx.rows.salt),
          eq(rowEvents.action, RowEventAction.OfflineConflict),
        ),
      );
    expect(event?.newValue).toMatchObject({ shelf_price: 3_500 });
  });

  it('lock expired and another operator took the market: conflict task_taken', async () => {
    const now = ctx.clock.now();
    await ctx.database.db
      .update(taskLocks)
      .set({ releasedAt: now, releaseReason: LockReleaseReason.Expired })
      .where(
        and(eq(taskLocks.taskId, fx.task.id), isNull(taskLocks.releasedAt)),
      );
    await ctx.database.db.insert(taskLocks).values({
      taskId: fx.task.id,
      lockedBy: fx.operators.b,
      lockedAt: now,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + LOCK_MINUTES * MS_PER_MINUTE),
    });

    const [result] = await sync([item(fx.rows.kefir, 9_900, 2)]);
    expect(result).toMatchObject({
      status: SyncItemStatus.Conflict,
      conflict_reason: SyncConflictReason.TaskTaken,
      marked: true,
      row: { shelf_price: 9_800 },
    });
  });
});
