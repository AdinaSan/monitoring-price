import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { MarketStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  OperatorListPageSchema,
  OperatorMarketsSchema,
} from '../src/modules/operators/dto/operator-activity.dto';
import {
  OperatorCalendarSchema,
  OperatorStatsSchema,
} from '../src/modules/operators/dto/operator-stats.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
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

describe('Operators: activity, markets, stats, calendar (BE-5.13, e2e, PGlite)', () => {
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

  it('requires a session and operators.view', async () => {
    await request(ctx.app.getHttpServer())
      .get(`${ADMIN_API}/operators/${fx.operators.a}/stats`)
      .expect(HttpStatus.UNAUTHORIZED);
    for (const path of [
      '',
      `/${fx.operators.a}/markets`,
      `/${fx.operators.a}/calendar?month=2026-12`,
    ]) {
      const res = await approver
        .get(`/operators${path}`)
        .expect(HttpStatus.FORBIDDEN);
      expect(errorOf(res.body).code).toBe(ErrorCode.FORBIDDEN);
    }
  });

  it('adds the current market, markets this wave and warning share to the list', async () => {
    const page = OperatorListPageSchema.parse(
      (await manager.get('/operators?q=Шахзод').expect(HttpStatus.OK)).body,
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.activity).toMatchObject({
      current_market: {
        task_id: fx.task.id,
        store: { name: 'Makro Чиланзар', chain_name: 'Makro', kind: 'chain' },
        basket: { code: 'KVI', name: 'KVI' },
        locked_at: '2026-12-15T04:00:00.000Z',
        expires_at: '2026-12-15T08:00:00.000Z',
      },
      wave: { iso_year: 2026, number: 51 },
      markets: 1,
      rows_checked: 2,
      warning_share_percent: 50,
    });
    const others = OperatorListPageSchema.parse(
      (await manager.get('/operators?q=Азиз').expect(HttpStatus.OK)).body,
    );
    expect(others.items[0]?.activity).toMatchObject({
      current_market: null,
      markets: 1,
      rows_checked: 1,
      warning_share_percent: 0,
    });
  });

  it("shows the operator's markets of the wave", async () => {
    const markets = OperatorMarketsSchema.parse(
      (
        await manager
          .get(`/operators/${fx.operators.a}/markets`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(markets.wave).toMatchObject({ number: 51 });
    expect(markets.current_market?.task_id).toBe(fx.task.id);
    expect(markets.items).toEqual([
      expect.objectContaining({
        task_id: fx.task.id,
        status: MarketStatus.InProgress,
        assigned: true,
        assignment_kind: 'permanent',
        rows_total: 5,
        rows_marked: 3,
      }),
    ]);
    const past = OperatorMarketsSchema.parse(
      (
        await manager
          .get(`/operators/${fx.operators.a}/markets?iso_year=2026&number=50`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(past.items.map((item) => item.task_id)).toEqual([fx.w50TaskId]);
  });

  it('counts visits, time, checked rows and warnings over a period', async () => {
    const stats = OperatorStatsSchema.parse(
      (
        await manager
          .get(
            `/operators/${fx.operators.a}/stats?from=2026-12-01&to=2026-12-15&group_by=week`,
          )
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(stats.totals).toEqual({
      visits: 2,
      visit_minutes_total: 150,
      visit_minutes_avg: 75,
      rows_checked: 2,
      rows_with_warnings: 1,
      warning_share_percent: 50,
    });
    expect(stats.previous).toMatchObject({
      from: '2026-11-16',
      to: '2026-11-30',
      visits: 0,
    });
    expect(
      stats.buckets.map((bucket) => [
        bucket.iso_week,
        bucket.visits,
        bucket.rows_checked,
      ]),
    ).toEqual([
      [49, 0, 0],
      [50, 1, 0],
      [51, 1, 2],
    ]);
    expect(
      stats.stores.map((store) => [store.store.name, store.visits]),
    ).toEqual([['Makro Чиланзар', 2]]);
  });

  it('returns the visit calendar of a month', async () => {
    const calendar = OperatorCalendarSchema.parse(
      (
        await superadmin
          .get(`/operators/${fx.operators.a}/calendar?month=2026-12`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(calendar.days).toEqual([
      {
        date: '2026-12-08',
        visits: 1,
        visit_minutes_total: 90,
        rows_checked: 0,
      },
      {
        date: '2026-12-14',
        visits: 0,
        visit_minutes_total: 0,
        rows_checked: 1,
      },
      {
        date: '2026-12-15',
        visits: 1,
        visit_minutes_total: 60,
        rows_checked: 1,
      },
    ]);
  });

  it('checks the region, the operator and the period', async () => {
    const foreign = await manager
      .get(
        `/operators/${fx.samarkandOperator}/stats?from=2026-12-01&to=2026-12-15`,
      )
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body).details).toMatchObject({
      reason: 'region_not_allowed',
    });
    await manager
      .get(`/operators/${randomUUID()}/markets`)
      .expect(HttpStatus.NOT_FOUND);
    await manager
      .get(`/operators/${fx.operators.a}/stats?from=2026-12-15&to=2026-12-01`)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await manager
      .get(`/operators/${fx.operators.a}/stats?from=2025-01-01&to=2026-12-01`)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await manager
      .get(`/operators/${fx.operators.a}/calendar?month=2026-13`)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });
});
