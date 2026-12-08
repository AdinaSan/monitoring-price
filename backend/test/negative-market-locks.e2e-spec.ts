import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import {
  LockReleaseReason,
  RowAvailability,
  RowStatus,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { addMs, MS_PER_MINUTE } from '../src/common/time/clock';
import { taskLocks, taskRows, userRegions } from '../src/database/schema';
import { AppRowSchema } from '../src/modules/app-rows/dto/app-row.dto';
import { AppTaskSchema } from '../src/modules/app-tasks/dto/app-task.dto';
import { CollectionTicker } from '../src/modules/queue/collection-ticker.service';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  APP_API,
  appRowsClient,
  LOCK_TIMEOUT_MINUTES,
  operatorToken,
} from './utils/app-rows-client';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { OPERATORS_PATH } from './utils/operator-access';

const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);
/** Строк в задании фикстуры: пять SKU корзины KVI. */
const ROWS_IN_TASK = 5;
const PAST_TIMEOUT_MS = (LOCK_TIMEOUT_MINUTES + 1) * MS_PER_MINUTE;

/**
 * ТЗ §11, Mini App: «Маркет занят другим оператором» (кто, сколько собрано, когда освободится),
 * «Блокировка истекла» (данные сохранены, взять снова — если свободен), «Доступ отключён офисом»
 * (Mini App закрыт, активный маркет освобождён, данные сохранены).
 */
describe('Negative scenarios: market locks and revoked access (§11, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let tokenA: string;
  let tokenB: string;
  const http = () => request(ctx.app.getHttpServer());
  const take = (token: string, taskId: string) =>
    http()
      .post(`${APP_API}/tasks/${taskId}/take`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send({ release_current: false });
  const shelfPriceOf = async (rowId: string) => {
    const [row] = await ctx.database.db
      .select({ shelfPrice: taskRows.shelfPrice, status: taskRows.status })
      .from(taskRows)
      .where(eq(taskRows.id, rowId));
    return row;
  };
  const enableFreeChoice = async () => {
    const superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    await http()
      .patch('/api/v1/admin/params/free_store_choice_enabled')
      .set(HttpHeader.Cookie, superadmin)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send({ value: true })
      .expect(HttpStatus.OK);
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(addMs(CURRENT_WAVE_START, 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    tokenA = await operatorToken(ctx, fx.operators.a);
    tokenB = await operatorToken(ctx, fx.operators.b);
    await ctx.database.db.insert(userRegions).values([
      { userId: fx.operators.a, regionId: ctx.fixtures.regions.samarkand },
      { userId: fx.operators.b, regionId: ctx.fixtures.regions.samarkand },
    ]);
    await enableFreeChoice();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('a market held by another operator: who, how much is collected and when it is released', async () => {
    await take(tokenA, fx.freeTaskId).expect(HttpStatus.OK);
    const saved = AppRowSchema.parse(
      (
        await appRowsClient(ctx.app, tokenA)
          .patch(fx.freeTaskRowId, {
            version: 1,
            availability: RowAvailability.InStock,
            shelf_price: 14_900,
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(saved.status).toBe(RowStatus.Entered);

    const busy = await take(tokenB, fx.freeTaskId).expect(HttpStatus.CONFLICT);
    const error = errorOf(busy.body);
    expect(error.code).toBe(ErrorCode.TASK_LOCKED);
    expect(error.details).toEqual({
      locked_by_name: 'Шахзод Р.',
      done: 1,
      total: ROWS_IN_TASK,
      expires_at: addMs(
        ctx.clock.now(),
        LOCK_TIMEOUT_MINUTES * MS_PER_MINUTE,
      ).toISOString(),
    });
  });

  it('lock expired: writes are refused, entered data is kept, the free market can be taken again', async () => {
    ctx.clock.advance(PAST_TIMEOUT_MS);
    const late = await appRowsClient(ctx.app, tokenA)
      .patch(fx.freeTaskRowId, {
        version: 2,
        availability: RowAvailability.InStock,
        shelf_price: 15_000,
      })
      .expect(HttpStatus.CONFLICT);
    expect(errorOf(late.body)).toMatchObject({
      code: ErrorCode.TASK_NOT_LOCKED_BY_YOU,
      details: { task_id: fx.freeTaskId },
    });
    expect(await shelfPriceOf(fx.freeTaskRowId)).toEqual({
      shelfPrice: 14_900,
      status: RowStatus.Entered,
    });

    const result = await ctx.app.get(CollectionTicker).run();
    expect(result.locks.expired).toBe(1);
    const retaken = AppTaskSchema.parse(
      (await take(tokenA, fx.freeTaskId).expect(HttpStatus.OK)).body,
    );
    expect(retaken.lock?.is_mine).toBe(true);
  });

  it('lock expired and another operator took the market: retake is refused with the holder', async () => {
    ctx.clock.advance(PAST_TIMEOUT_MS);
    await take(tokenB, fx.freeTaskId).expect(HttpStatus.OK);
    const refused = await take(tokenA, fx.freeTaskId).expect(
      HttpStatus.CONFLICT,
    );
    expect(errorOf(refused.body)).toMatchObject({
      code: ErrorCode.TASK_LOCKED,
      details: { locked_by_name: 'Азиз К.', done: 1, total: ROWS_IN_TASK },
    });
  });

  it('access disabled by the office: Mini App closed, the active market released, data kept', async () => {
    await take(tokenA, fx.task.id).expect(HttpStatus.OK);
    await appRowsClient(ctx.app, tokenA)
      .patch(fx.rows.kefir, {
        version: 1,
        availability: RowAvailability.InStock,
        shelf_price: 8_200,
      })
      .expect(HttpStatus.OK);

    const manager = await loginAs(ctx.app, LOGINS.manager);
    await http()
      .post(`${OPERATORS_PATH}/${fx.operators.a}/revoke`)
      .set(HttpHeader.Cookie, manager)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send({})
      .expect(HttpStatus.OK);

    const closed = await http()
      .get(`${APP_API}/tasks`)
      .set(HttpHeader.Authorization, `Bearer ${tokenA}`)
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(closed.body).code).toBe(ErrorCode.OPERATOR_REVOKED);

    const locks = await ctx.database.db
      .select()
      .from(taskLocks)
      .where(eq(taskLocks.taskId, fx.task.id));
    expect(locks).toEqual([
      expect.objectContaining({
        lockedBy: fx.operators.a,
        releaseReason: LockReleaseReason.OperatorDisabled,
        releasedAt: ctx.clock.now(),
      }),
    ]);
    expect(await shelfPriceOf(fx.rows.kefir)).toEqual({
      shelfPrice: 8_200,
      status: RowStatus.Entered,
    });
  });
});
