import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { MarketStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { userRegions } from '../src/database/schema';
import {
  AppTaskListSchema,
  AppTaskSchema,
} from '../src/modules/app-tasks/dto/app-task.dto';
import { CollectionTicker } from '../src/modules/queue/collection-ticker.service';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  APP_API,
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

const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);

describe('Mini App tasks: take, busy, switch, release, expiry, office unlock (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let tokenA: string;
  let tokenB: string;
  let superadmin: string;
  let manager: string;
  const http = () => request(ctx.app.getHttpServer());
  const asOperator = (token: string) => ({
    list: () =>
      http()
        .get(`${APP_API}/tasks`)
        .set(HttpHeader.Authorization, `Bearer ${token}`),
    take: (taskId: string, releaseCurrent = false) =>
      http()
        .post(`${APP_API}/tasks/${taskId}/take`)
        .set(HttpHeader.Authorization, `Bearer ${token}`)
        .send({ release_current: releaseCurrent }),
    release: (taskId: string) =>
      http()
        .post(`${APP_API}/tasks/${taskId}/release`)
        .set(HttpHeader.Authorization, `Bearer ${token}`)
        .send({}),
  });

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    tokenA = await operatorToken(ctx, fx.operators.a);
    tokenB = await operatorToken(ctx, fx.operators.b);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('lists my assigned task, no active market yet', async () => {
    const list = AppTaskListSchema.parse(
      (await asOperator(tokenA).list().expect(HttpStatus.OK)).body,
    );
    expect(list.assigned.map((task) => task.id)).toContain(fx.task.id);
    expect(list.active_task_id).toBeNull();
    expect(list.free).toEqual([]);
    expect(list.lock_duration_minutes).toBe(LOCK_TIMEOUT_MINUTES);
  });

  it('refuses a task assigned to another operator', async () => {
    const res = await asOperator(tokenA)
      .take(fx.otherTaskId)
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(res.body).code).toBe(ErrorCode.TASK_NOT_AVAILABLE);
  });

  it('a free market taken by A is «Занят» for B (free choice on)', async () => {
    await ctx.database.db.insert(userRegions).values([
      { userId: fx.operators.a, regionId: ctx.fixtures.regions.samarkand },
      { userId: fx.operators.b, regionId: ctx.fixtures.regions.samarkand },
    ]);
    await http()
      .patch('/api/v1/admin/params/free_store_choice_enabled')
      .set(HttpHeader.Cookie, superadmin)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send({ value: true })
      .expect(HttpStatus.OK);
    await asOperator(tokenB).take(fx.otherTaskId).expect(HttpStatus.OK);

    const free = AppTaskListSchema.parse(
      (await asOperator(tokenA).list().expect(HttpStatus.OK)).body,
    );
    expect(free.free.map((task) => task.id)).toContain(fx.freeTaskId);

    const taken = AppTaskSchema.parse(
      (await asOperator(tokenA).take(fx.freeTaskId).expect(HttpStatus.OK)).body,
    );
    expect(taken.lock?.is_mine).toBe(true);
    expect(taken.status).toBe(MarketStatus.InProgress);

    const busy = await asOperator(tokenB)
      .take(fx.freeTaskId)
      .expect(HttpStatus.CONFLICT);
    const error = errorOf(busy.body);
    expect(error.code).toBe(ErrorCode.TASK_LOCKED);
    expect(JSON.stringify(error.details)).toContain('Шахзод');
  });

  it('a second market needs release_current', async () => {
    const res = await asOperator(tokenA)
      .take(fx.task.id)
      .expect(HttpStatus.CONFLICT);
    const error = errorOf(res.body);
    expect(error.code).toBe(ErrorCode.OPERATOR_HAS_ACTIVE_TASK);
    expect(JSON.stringify(error.details)).toContain(fx.freeTaskId);

    await asOperator(tokenA).take(fx.task.id, true).expect(HttpStatus.OK);
    const list = AppTaskListSchema.parse(
      (await asOperator(tokenA).list().expect(HttpStatus.OK)).body,
    );
    expect(list.active_task_id).toBe(fx.task.id);
  });

  it('take is idempotent for my own market, release frees it', async () => {
    await asOperator(tokenA).take(fx.task.id).expect(HttpStatus.OK);
    await asOperator(tokenA).release(fx.task.id).expect(HttpStatus.NO_CONTENT);
    await asOperator(tokenA).release(fx.task.id).expect(HttpStatus.NO_CONTENT);
    const list = AppTaskListSchema.parse(
      (await asOperator(tokenA).list().expect(HttpStatus.OK)).body,
    );
    expect(list.active_task_id).toBeNull();
  });

  it('a market without activity for the timeout is released by the tick', async () => {
    ctx.clock.advance((LOCK_TIMEOUT_MINUTES + 1) * MS_PER_MINUTE);
    const result = await ctx.app.get(CollectionTicker).run();
    expect(result.locks.expired).toBeGreaterThanOrEqual(1);
    const list = AppTaskListSchema.parse(
      (await asOperator(tokenB).list().expect(HttpStatus.OK)).body,
    );
    expect(list.active_task_id).toBeNull();
  });

  it('the office unlocks a market in its region', async () => {
    await asOperator(tokenA).take(fx.task.id).expect(HttpStatus.OK);
    await http()
      .post(`/api/v1/admin/tasks/${fx.task.id}/unlock`)
      .set(HttpHeader.Cookie, manager)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .expect(HttpStatus.NO_CONTENT);
    const list = AppTaskListSchema.parse(
      (await asOperator(tokenA).list().expect(HttpStatus.OK)).body,
    );
    expect(list.active_task_id).toBeNull();
  });
});
