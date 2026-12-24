import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { MarketStatus, RowWarning } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { tasks, waves } from '../src/database/schema';
import { DashboardAttentionSchema } from '../src/modules/dashboard/dto/dashboard-attention.dto';
import { DashboardLiveSchema } from '../src/modules/dashboard/dto/dashboard-live.dto';
import { DashboardMatrixSchema } from '../src/modules/dashboard/dto/dashboard-matrix.dto';
import { DashboardSummarySchema } from '../src/modules/dashboard/dto/dashboard-summary.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type DashboardFixture,
  seedDashboardFixture,
} from './fixtures/dashboard-fixture';
import { adminClient, ADMIN_API } from './utils/admin-client';
import { errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

describe('Dashboard (BE-5.09, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: DashboardFixture;
  let superadmin: ReturnType<typeof adminClient>;
  let manager: ReturnType<typeof adminClient>;
  let approver: ReturnType<typeof adminClient>;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedDashboardFixture(ctx);
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
    approver = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.approver));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('requires a session', async () => {
    for (const path of ['', '/now', '/matrix', '/attention', '/live']) {
      await request(ctx.app.getHttpServer())
        .get(`${ADMIN_API}/dashboard${path}`)
        .expect(HttpStatus.UNAUTHORIZED);
    }
  });

  it('summarises the latest wave for the superadmin: regions, coverage metric, days', async () => {
    const summary = DashboardSummarySchema.parse(
      (await superadmin.get('/dashboard').expect(HttpStatus.OK)).body,
    );
    expect(summary.wave).toMatchObject({ iso_year: 2026, number: 51 });
    expect(summary.wave?.waves).toHaveLength(1);
    expect(summary.tasks).toMatchObject({
      total: 3,
      in_progress: 2,
      not_started: 1,
    });
    expect(summary.stores).toBe(3);
    expect(summary.rows).toMatchObject({
      total: 10,
      marked: 4,
      attention: 1,
      office_checked: 1,
      with_warnings: 1,
    });
    expect(summary.progress_percent).toBe(40);
    expect(summary.price_coverage).toMatchObject({
      code: 'coverage',
      format: 'percent',
    });
    expect(summary.price_coverage?.value).toBeCloseTo(0.4);
    expect(summary.regions.map((region) => region.region.id)).toEqual([
      ctx.fixtures.regions.tashkent,
      ctx.fixtures.regions.samarkand,
    ]);
    expect(summary.regions[1]).toMatchObject({
      stores: 1,
      rows: { total: 5, marked: 1 },
      price_coverage: 0.2,
    });
    expect(summary.collection).toMatchObject({
      checked_total: 3,
      checked_today: 2,
    });
    expect(
      summary.collection.days.map((day) => [
        day.date,
        day.total,
        day.is_future,
      ]),
    ).toEqual([
      ['2026-12-14', 1, false],
      ['2026-12-15', 2, false],
      ['2026-12-16', 0, true],
    ]);
  });

  it('limits a manager to own regions; a foreign region is 403', async () => {
    const summary = DashboardSummarySchema.parse(
      (await manager.get('/dashboard').expect(HttpStatus.OK)).body,
    );
    expect(summary.regions.map((region) => region.region.id)).toEqual([
      ctx.fixtures.regions.tashkent,
    ]);
    expect(summary.tasks.total).toBe(2);
    const foreign = await manager
      .get(`/dashboard?region_id=${ctx.fixtures.regions.samarkand}`)
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body)).toMatchObject({
      code: ErrorCode.FORBIDDEN,
      details: { reason: 'region_not_allowed' },
    });
  });

  it('selects a week or one wave; validates the selection', async () => {
    const week = DashboardSummarySchema.parse(
      (
        await approver
          .get('/dashboard?iso_year=2026&number=50')
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(week.tasks).toMatchObject({ total: 1, collected: 1 });
    const single = DashboardSummarySchema.parse(
      (
        await superadmin
          .get(`/dashboard?wave_id=${fx.task.waveId}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(single.wave?.waves.map((wave) => wave.id)).toEqual([fx.task.waveId]);
    const empty = DashboardSummarySchema.parse(
      (
        await superadmin
          .get('/dashboard?iso_year=2025&number=1')
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(empty.wave?.waves).toEqual([]);
    expect(empty.collection.days).toEqual([]);
    await superadmin
      .get('/dashboard?iso_year=2026')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await superadmin
      .get(`/dashboard?wave_id=${fx.task.waveId}&iso_year=2026&number=51`)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await superadmin
      .get(`/dashboard?wave_id=${randomUUID()}`)
      .expect(HttpStatus.NOT_FOUND);
  });

  it('builds the coverage matrix: stores × baskets with status and rows', async () => {
    const matrix = DashboardMatrixSchema.parse(
      (await superadmin.get('/dashboard/matrix').expect(HttpStatus.OK)).body,
    );
    const basketId = matrix.wave?.waves[0]?.basket.id;
    expect(matrix.items.map((item) => item.store.name)).toEqual([
      'Makro Самарканд',
      'Makro Чиланзар',
      'Makro Юнусабад',
    ]);
    expect(matrix.items[1]?.cells).toEqual([
      {
        wave_id: fx.task.waveId,
        basket_id: basketId,
        task_id: fx.task.id,
        status: MarketStatus.InProgress,
        operator: { id: fx.operators.a, full_name: 'Шахзод Рахимов' },
        rows_total: 5,
        rows_marked: 3,
      },
    ]);
    const own = DashboardMatrixSchema.parse(
      (await manager.get('/dashboard/matrix').expect(HttpStatus.OK)).body,
    );
    expect(own.items).toHaveLength(2);
  });

  it('lists rows needing attention with the deviation and problem markets', async () => {
    const attention = DashboardAttentionSchema.parse(
      (await superadmin.get('/dashboard/attention').expect(HttpStatus.OK)).body,
    );
    expect(attention.rows.total).toBe(1);
    expect(attention.rows.items[0]).toMatchObject({
      id: fx.rows.kefir,
      warnings: [RowWarning.PriceDeviation],
      shelf_price: 12_000,
      previous_price: 8_000,
      deviation_percent: 50,
      operator: { id: fx.operators.a },
    });
    expect(attention.markets).toMatchObject({
      total: 1,
      by_kind: { stuck: 1, overdue: 0 },
      items: [{ task_id: fx.freeTaskId, kinds: ['stuck'] }],
    });
    const own = DashboardAttentionSchema.parse(
      (await manager.get('/dashboard/attention').expect(HttpStatus.OK)).body,
    );
    expect(own.markets.total).toBe(0);
    const past = DashboardAttentionSchema.parse(
      (
        await manager
          .get('/dashboard/attention?iso_year=2026&number=50&limit=5')
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(past.markets.items).toEqual([
      expect.objectContaining({ task_id: fx.w50TaskId, kinds: ['overdue'] }),
    ]);
    await superadmin
      .get('/dashboard/attention?limit=0')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('shows who is in a market now; the office unlock clears it', async () => {
    const live = DashboardLiveSchema.parse(
      (await manager.get('/dashboard/live').expect(HttpStatus.OK)).body,
    );
    expect(live).toMatchObject({
      server_time: '2026-12-15T07:00:00.000Z',
      lock_timeout_minutes: 180,
      items: [
        {
          task_id: fx.task.id,
          operator: { id: fx.operators.a },
          store: { name: 'Makro Чиланзар' },
          basket: { code: 'KVI' },
          expires_at: '2026-12-15T08:00:00.000Z',
        },
      ],
    });
    await approver
      .post(`/tasks/${fx.task.id}/unlock`)
      .expect(HttpStatus.FORBIDDEN);
    await manager
      .post(`/tasks/${randomUUID()}/unlock`)
      .expect(HttpStatus.NOT_FOUND);
    await manager
      .post(`/tasks/${fx.task.id}/unlock`)
      .expect(HttpStatus.NO_CONTENT);
    const after = DashboardLiveSchema.parse(
      (await superadmin.get('/dashboard/live').expect(HttpStatus.OK)).body,
    );
    expect(after.items).toEqual([]);
    await manager
      .get(`/dashboard/live?region_id=${ctx.fixtures.regions.samarkand}`)
      .expect(HttpStatus.FORBIDDEN);
  });

  // Последним: добавляет вторую волну корзины в ту же неделю и меняет общие данные.
  it('keeps two waves of one basket in the same week apart', async () => {
    const { db } = ctx.database;
    const [first] = await db
      .select()
      .from(waves)
      .where(eq(waves.id, fx.task.waveId));
    const [firstTask] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, fx.task.id));
    if (!first || !firstTask) throw new Error('Fixture wave or task missing');
    const startsAt = new Date('2026-12-16T19:00:00Z');
    const [second] = await db
      .insert(waves)
      .values({
        basketId: first.basketId,
        basketVersionId: first.basketVersionId,
        isoYear: first.isoYear,
        number: first.number,
        startsAt,
        endsAt: new Date('2026-12-18T19:00:00Z'),
        weightsFrozenAt: startsAt,
      })
      .returning();
    if (!second) throw new Error('Wave was not inserted');
    const [secondTask] = await db
      .insert(tasks)
      .values({
        waveId: second.id,
        storeId: firstTask.storeId,
        regionId: firstTask.regionId,
        status: MarketStatus.Rework,
      })
      .returning();
    if (!secondTask) throw new Error('Task was not inserted');

    const matrix = DashboardMatrixSchema.parse(
      (await superadmin.get('/dashboard/matrix').expect(HttpStatus.OK)).body,
    );
    expect(matrix.wave?.waves.map((wave) => wave.id)).toEqual([
      first.id,
      second.id,
    ]);
    const row = matrix.items.find(
      (item) => item.store.id === firstTask.storeId,
    );
    expect(
      row?.cells.map((cell) => [cell.wave_id, cell.task_id, cell.status]),
    ).toEqual([
      [first.id, fx.task.id, MarketStatus.InProgress],
      [second.id, secondTask.id, MarketStatus.Rework],
    ]);

    const attention = DashboardAttentionSchema.parse(
      (await superadmin.get('/dashboard/attention').expect(HttpStatus.OK)).body,
    );
    const own = attention.markets.items.filter(
      (item) => item.store.id === firstTask.storeId,
    );
    expect(
      own.map((item) => [item.task_id, item.wave_id, item.wave_starts_at]),
    ).toEqual(
      expect.arrayContaining([
        [fx.task.id, first.id, first.startsAt.toISOString()],
        [secondTask.id, second.id, startsAt.toISOString()],
      ]),
    );
    expect(own).toHaveLength(2);
  });
});
