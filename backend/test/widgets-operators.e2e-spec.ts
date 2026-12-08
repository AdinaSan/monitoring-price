import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { InputQualityWidgetSchema } from '../src/modules/widgets/types/input-quality/input-quality.dto';
import { OperatorRatingWidgetSchema } from '../src/modules/widgets/types/operator-rating/operator-rating.dto';
import { OperatorVisitsWidgetSchema } from '../src/modules/widgets/types/operator-visits/operator-visits.dto';
import { WaveCoverageWidgetSchema } from '../src/modules/widgets/types/wave-coverage/wave-coverage.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  seedWidgetsFixture,
  type WidgetsFixture,
} from './fixtures/widgets-fixture';
import { adminClient } from './utils/admin-client';
import { errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

describe('Widgets: collection and operators (BE-7.04, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: WidgetsFixture;
  let superadmin: ReturnType<typeof adminClient>;
  let manager: ReturnType<typeof adminClient>;
  let approver: ReturnType<typeof adminClient>;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedWidgetsFixture(ctx);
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

  const body = async (
    client: typeof superadmin,
    path: string,
  ): Promise<unknown> =>
    (await client.get(`/widgets/${path}`).expect(HttpStatus.OK)).body;

  it('shows the wave coverage by status and basket', async () => {
    const latest = WaveCoverageWidgetSchema.parse(
      await body(superadmin, 'wave_coverage'),
    );
    expect(latest.tasks).toMatchObject({
      total: 3,
      in_progress: 2,
      not_started: 1,
    });
    expect(latest).toMatchObject({
      stores: 3,
      collected_percent: 0,
      approved_percent: 0,
    });
    expect(latest.baskets).toHaveLength(1);
    const oneWave = WaveCoverageWidgetSchema.parse(
      await body(approver, `wave_coverage?wave_id=${fx.task.waveId}`),
    );
    expect(oneWave.tasks.total).toBe(2);
    const own = WaveCoverageWidgetSchema.parse(
      await body(manager, 'wave_coverage?iso_year=2026&number=50'),
    );
    expect(own).toMatchObject({ collected_percent: 100, stores: 1 });
  });

  it('ranks operators by rows, speed and region scope', async () => {
    const rating = OperatorRatingWidgetSchema.parse(
      await body(superadmin, 'operator_rating'),
    );
    expect(
      rating.operators.map((item) => [
        item.operator.id,
        item.rows,
        item.visits,
      ]),
    ).toEqual([
      [fx.operators.a, 2, 1],
      [fx.operators.b, 1, 0],
    ]);
    expect(rating.operators[0]).toMatchObject({
      stores: 1,
      average_visit_minutes: 60,
      warning_percent: 50,
      error_percent: 50,
    });
    const bySpeed = OperatorRatingWidgetSchema.parse(
      await body(superadmin, 'operator_rating?sort=speed&limit=1'),
    );
    expect(bySpeed.operators.map((item) => item.operator.id)).toEqual([
      fx.operators.a,
    ]);
    const own = OperatorRatingWidgetSchema.parse(
      await body(manager, 'operator_rating'),
    );
    expect(own.operators.map((item) => item.operator.id)).toEqual([
      fx.operators.a,
    ]);
  });

  it('shows where operators collected and the input quality', async () => {
    const visits = OperatorVisitsWidgetSchema.parse(
      await body(superadmin, 'operator_visits'),
    );
    expect(visits.total_visits).toBe(1);
    expect(visits.stores[0]).toMatchObject({
      store: { name: 'Makro Чиланзар' },
      visits: 1,
      operators: 1,
      minutes: 60,
    });
    expect(visits.regions.map((item) => item.region.id)).toEqual([
      ctx.fixtures.regions.tashkent,
    ]);
    const quality = InputQualityWidgetSchema.parse(
      await body(superadmin, 'input_quality'),
    );
    expect(quality.total).toMatchObject({
      rows: 3,
      with_warnings: 1,
      returned: 1,
      errors: 1,
      error_percent: 33.3,
    });
    expect(quality.operators[0]).toMatchObject({
      operator: { id: fx.operators.a },
      returned: 1,
      error_percent: 50,
    });
  });

  it('rejects a foreign region and invalid filters', async () => {
    for (const path of [
      'operator_rating',
      'operator_visits',
      'input_quality',
    ]) {
      const foreign = await manager
        .get(`/widgets/${path}?region_id=${ctx.fixtures.regions.samarkand}`)
        .expect(HttpStatus.FORBIDDEN);
      expect(errorOf(foreign.body).code).toBe(ErrorCode.FORBIDDEN);
    }
    await superadmin
      .get('/widgets/operator_rating?sort=fastest')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await superadmin
      .get(
        `/widgets/wave_coverage?wave_id=${fx.task.waveId}&iso_year=2026&number=51`,
      )
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await superadmin
      .get(`/widgets/wave_coverage?wave_id=${fx.task.id}`)
      .expect(HttpStatus.NOT_FOUND);
  });
});
