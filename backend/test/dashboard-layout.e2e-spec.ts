import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { DashboardLayoutSchema } from '../src/modules/widgets/layout/dto/dashboard-layout.dto';
import { WidgetType } from '../src/modules/widgets/widget.enums';
import { LOGINS } from './fixtures/admin-fixtures';
import { ADMIN_API, adminClient } from './utils/admin-client';
import { errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const SKU_ID = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5e40';

describe('Dashboard layout (BE-7.04, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let manager: ReturnType<typeof adminClient>;
  let approver: ReturnType<typeof adminClient>;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
    approver = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.approver));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  const layoutOf = async (client: typeof manager) =>
    DashboardLayoutSchema.parse(
      (await client.get('/dashboard/layout').expect(HttpStatus.OK)).body,
    );

  const widgets = [
    {
      id: 'promos',
      type: WidgetType.CompetitorPromos,
      size: 'full',
      filters: { sku_id: SKU_ID, weeks: 8 },
    },
    {
      id: 'coverage',
      type: WidgetType.WaveCoverage,
      size: 'narrow',
      filters: { iso_year: 2026, number: 51 },
    },
  ];

  it('requires a session', async () => {
    await request(ctx.app.getHttpServer())
      .get(`${ADMIN_API}/dashboard/layout`)
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('gives each role its default layout', async () => {
    const managerDefault = await layoutOf(manager);
    expect(managerDefault).toMatchObject({
      is_default: true,
      updated_at: null,
    });
    expect(managerDefault.widgets.map((widget) => widget.type)).toEqual([
      WidgetType.WaveCoverage,
      WidgetType.InputQuality,
      WidgetType.OperatorRating,
      WidgetType.OperatorVisits,
      WidgetType.TopRisers,
    ]);
    const approverDefault = await layoutOf(approver);
    expect(approverDefault.widgets.map((widget) => widget.type)).toContain(
      WidgetType.BasketCost,
    );
  });

  it('saves and loads the layout per user; reset returns the default', async () => {
    const saved = DashboardLayoutSchema.parse(
      (
        await manager
          .put('/dashboard/layout', { widgets })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(saved).toMatchObject({ is_default: false, widgets });
    const loaded = await layoutOf(manager);
    expect(loaded.widgets).toEqual(widgets);
    expect(loaded.updated_at).not.toBeNull();
    expect((await layoutOf(approver)).is_default).toBe(true);
    const reordered = [...widgets].reverse();
    await manager
      .put('/dashboard/layout', { widgets: reordered })
      .expect(HttpStatus.OK);
    expect(
      (await layoutOf(manager)).widgets.map((widget) => widget.id),
    ).toEqual(['coverage', 'promos']);
    const reset = DashboardLayoutSchema.parse(
      (await manager.delete('/dashboard/layout').expect(HttpStatus.OK)).body,
    );
    expect(reset.is_default).toBe(true);
    expect((await layoutOf(manager)).is_default).toBe(true);
  });

  it('validates types, sizes, filters and ids', async () => {
    const invalid = [
      [{ ...widgets[0], type: 'weather' }],
      [{ ...widgets[0], size: 'narrow' }],
      [{ ...widgets[0], filters: { weeks: 8 } }],
      [{ ...widgets[1], filters: { sku_id: SKU_ID } }],
      [{ ...widgets[1], filters: { iso_year: 2026 } }],
      [{ ...widgets[1], filters: { color: 'red' } }],
      [widgets[1], widgets[1]],
      Array.from({ length: 25 }, (_, index) => ({
        ...widgets[1],
        id: `w${index}`,
      })),
    ];
    for (const body of invalid) {
      const response = await manager
        .put('/dashboard/layout', { widgets: body })
        .expect(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(errorOf(response.body).code).toBe(ErrorCode.VALIDATION_FAILED);
    }
  });

  it('rejects a widget filtered by a foreign region', async () => {
    const response = await manager
      .put('/dashboard/layout', {
        widgets: [
          {
            ...widgets[1],
            filters: { region_id: ctx.fixtures.regions.samarkand },
          },
        ],
      })
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(response.body)).toMatchObject({
      code: ErrorCode.FORBIDDEN,
      details: { reason: 'region_not_allowed' },
    });
    expect((await layoutOf(manager)).is_default).toBe(true);
  });
});
