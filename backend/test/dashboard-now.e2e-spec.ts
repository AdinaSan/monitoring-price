import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { MarketStatus, WaveCloseReason, WaveStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { tasks, waves } from '../src/database/schema';
import { DashboardAttentionSchema } from '../src/modules/dashboard/dto/dashboard-attention.dto';
import { DashboardNowSchema } from '../src/modules/dashboard/dto/dashboard-now.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { one } from './fixtures/app-rows-catalog';
import {
  DASHBOARD_NOW,
  type DashboardFixture,
  seedDashboardFixture,
} from './fixtures/dashboard-fixture';
import { ADMIN_API, adminClient } from './utils/admin-client';
import { errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

/** Второй сбор KVI на той же неделе W51: последний день — 17 декабря. */
const SECOND_START = new Date('2026-12-14T19:00:00Z');
const SECOND_END = new Date('2026-12-17T19:00:00Z');

/**
 * Три сбора KVI: W49 закрыт и полностью утверждён, W50 закрыт с одним собранным маркетом,
 * W51 идёт (Ташкент: «В работе» со строкой «Внимание» и «Не начат»; Самарканд: «В работе»).
 */
describe('Dashboard now (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: DashboardFixture;
  let superadmin: ReturnType<typeof adminClient>;
  let manager: ReturnType<typeof adminClient>;
  let approver: ReturnType<typeof adminClient>;
  let w50: string;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedDashboardFixture(ctx);
    const client = async (login: string) =>
      adminClient(ctx.app, await loginAs(ctx.app, login));
    superadmin = await client(LOGINS.superadmin);
    manager = await client(LOGINS.manager);
    approver = await client(LOGINS.approver);
    const { db } = ctx.database;
    for (const number of [49, 50]) {
      await db
        .update(waves)
        .set({
          status: WaveStatus.Closed,
          closedAt: DASHBOARD_NOW,
          closeReason: WaveCloseReason.Deadline,
        })
        .where(eq(waves.number, number));
    }
    w50 = one(
      await db.select().from(tasks).where(eq(tasks.id, fx.w50TaskId)),
    ).waveId;
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  const now = async (client: ReturnType<typeof adminClient>, query = '') =>
    DashboardNowSchema.parse(
      (await client.get(`/dashboard/now${query}`).expect(HttpStatus.OK)).body,
    );

  it('requires a session', async () => {
    await request(ctx.app.getHttpServer())
      .get(`${ADMIN_API}/dashboard/now`)
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('superadmin: counters, first targets, running and closed-but-unapproved collections', async () => {
    const body = await now(superadmin);
    expect(body.to_review).toEqual({
      tasks: 1,
      first: { wave_id: w50, task_id: fx.w50TaskId },
    });
    expect(body.to_approve).toEqual({ tasks: 0, first: null });
    expect(body.attention).toEqual({
      rows: 1,
      tasks: 1,
      first: { wave_id: fx.task.waveId, task_id: fx.task.id },
    });
    expect(body.collecting).toEqual({
      tasks: 3,
      not_started: 1,
      in_progress: 2,
      rework: 0,
      due_today: 0,
      overdue: 0,
      first: { wave_id: fx.task.waveId, task_id: fx.otherTaskId },
    });
    expect(
      body.collections.map((item) => [
        item.wave_id,
        item.basket.code,
        item.status,
        item.days_left,
        item.tasks.total,
      ]),
    ).toEqual([
      [w50, 'KVI', WaveStatus.Closed, null, 1],
      [fx.task.waveId, 'KVI', WaveStatus.Active, 1, 3],
    ]);
  });

  it('manager and approver see only own regions; a foreign region is 403', async () => {
    for (const client of [manager, approver]) {
      const body = await now(client);
      expect(body.collecting).toMatchObject({
        tasks: 2,
        not_started: 1,
        in_progress: 1,
      });
      expect(body.collections.map((item) => item.tasks.total)).toEqual([1, 2]);
    }
    const { tashkent, samarkand } = ctx.fixtures.regions;
    const foreign = await manager
      .get(`/dashboard/now?region_id=${samarkand}`)
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body)).toMatchObject({
      code: ErrorCode.FORBIDDEN,
      details: { reason: 'region_not_allowed' },
    });
    const own = await now(superadmin, `?region_id=${samarkand}`);
    expect(own.region_id).toBe(samarkand);
    // Закрытый W50 в Самарканде заданий не имеет — там только идущий сбор.
    expect(own.collections.map((item) => item.wave_id)).toEqual([
      fx.task.waveId,
    ]);
    expect(own.to_review.tasks).toBe(0);
    expect((await now(manager, `?region_id=${tashkent}`)).to_review.tasks).toBe(
      1,
    );
    await superadmin
      .get('/dashboard/now?region_id=nope')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('attention?current=true covers the same collections as the tile', async () => {
    const attention = DashboardAttentionSchema.parse(
      (
        await superadmin
          .get('/dashboard/attention?current=true')
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(attention.wave).toBeNull();
    expect(attention.rows).toMatchObject({
      total: 1,
      items: [{ wave_id: fx.task.waveId, task_id: fx.task.id }],
    });
    expect(attention.markets.items.map((item) => item.task_id)).toEqual([
      fx.w50TaskId,
      fx.freeTaskId,
    ]);
    await superadmin
      .get('/dashboard/attention?current=true&iso_year=2026&number=51')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await superadmin
      .get(`/dashboard/attention?current=true&wave_id=${randomUUID()}`)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await manager
      .get(
        `/dashboard/attention?current=true&region_id=${ctx.fixtures.regions.samarkand}`,
      )
      .expect(HttpStatus.FORBIDDEN);
  });

  it('a market sent to approval moves to the approver; an approved one leaves with its collection', async () => {
    const { db } = ctx.database;
    const set = (values: Partial<typeof tasks.$inferInsert>) =>
      db.update(tasks).set(values).where(eq(tasks.id, fx.w50TaskId));
    await set({
      sentToApprovalAt: DASHBOARD_NOW,
      sentToApprovalBy: ctx.fixtures.users.manager,
    });
    const sent = await now(approver);
    expect(sent.to_review).toEqual({ tasks: 0, first: null });
    expect(sent.to_approve).toEqual({
      tasks: 1,
      first: { wave_id: w50, task_id: fx.w50TaskId },
    });
    expect(sent.collections[0]).toMatchObject({
      wave_id: w50,
      tasks: { total: 1, collected: 1 },
    });

    await set({ status: MarketStatus.Approved, approvedAt: DASHBOARD_NOW });
    const approved = await now(approver);
    expect(approved.to_approve.tasks).toBe(0);
    expect(approved.collections.map((item) => item.wave_id)).toEqual([
      fx.task.waveId,
    ]);

    await set({ status: MarketStatus.NotCollected, approvedAt: null });
    await set({ sentToApprovalAt: null, sentToApprovalBy: null });
    expect(
      (await now(approver)).collections.map((item) => item.wave_id),
    ).toEqual([fx.task.waveId]);
  });

  // Последним: добавляет второй сбор корзины в ту же неделю.
  it('keeps two collections of one basket in the same week apart', async () => {
    const { db } = ctx.database;
    const first = one(
      await db.select().from(waves).where(eq(waves.id, fx.task.waveId)),
    );
    const firstTask = one(
      await db.select().from(tasks).where(eq(tasks.id, fx.task.id)),
    );
    const second = one(
      await db
        .insert(waves)
        .values({
          basketId: first.basketId,
          basketVersionId: first.basketVersionId,
          isoYear: first.isoYear,
          number: first.number,
          startsAt: SECOND_START,
          endsAt: SECOND_END,
          weightsFrozenAt: SECOND_START,
        })
        .returning(),
    );
    const secondTask = one(
      await db
        .insert(tasks)
        .values({
          waveId: second.id,
          storeId: firstTask.storeId,
          regionId: firstTask.regionId,
          status: MarketStatus.Collected,
        })
        .returning(),
    );
    const body = await now(manager);
    expect(
      body.collections.map((item) => [
        item.wave_id,
        item.starts_at,
        item.days_left,
        item.tasks.collected,
      ]),
    ).toEqual([
      [first.id, first.startsAt.toISOString(), 1, 0],
      [second.id, SECOND_START.toISOString(), 2, 1],
    ]);
    expect(body.to_review).toEqual({
      tasks: 1,
      first: { wave_id: second.id, task_id: secondTask.id },
    });
  });
});
