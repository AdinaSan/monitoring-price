import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { PromoHistorySchema } from '../src/modules/promo-history/dto/promo-history.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  seedWidgetsFixture,
  type WidgetsFixture,
} from './fixtures/widgets-fixture';
import { ADMIN_API, adminClient } from './utils/admin-client';
import { errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

describe('Competitor promo history (BE-7.03, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: WidgetsFixture;
  let superadmin: ReturnType<typeof adminClient>;
  let manager: ReturnType<typeof adminClient>;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedWidgetsFixture(ctx);
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  const history = async (client: typeof superadmin, query: string) =>
    PromoHistorySchema.parse(
      (
        await client
          .get(`/promo-history?sku_id=${fx.skus.milk}${query}`)
          .expect(HttpStatus.OK)
      ).body,
    );

  it('requires a session', async () => {
    await request(ctx.app.getHttpServer())
      .get(`${ADMIN_API}/promo-history?sku_id=${fx.skus.milk}`)
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('lists promo episodes with mechanic, prices, discount and frequency', async () => {
    const page = await history(superadmin, '');
    expect(page.sku).toMatchObject({
      id: fx.skus.milk,
      code: '101010102-00005',
    });
    expect(page.period.weeks.map((week) => week.number)).toEqual([49, 50, 51]);
    expect(page.meta).toMatchObject({ total: 2, page: 1 });
    expect(page.items[0]).toMatchObject({
      store: { name: 'Makro Самарканд' },
      region_id: ctx.fixtures.regions.samarkand,
      mechanic: { id: fx.promoTypeId, code: 'two_plus_one' },
      first_week: { number: 51 },
      last_week: { number: 51 },
      promo_until: '2026-12-20',
      ongoing: true,
      promo_price: 10_000,
      regular_price: 15_000,
      discount_percent: 33.3,
    });
    expect(page.items[1]).toMatchObject({
      store: { name: 'Makro Чиланзар' },
      mechanic: null,
      first_week: { number: 50 },
      waves_count: 1,
      promo_until: null,
      ongoing: false,
      promo_price: 14_500,
      regular_price: 16_900,
      discount_percent: 14.2,
    });
    expect(page.summary).toMatchObject({
      weeks_observed: 3,
      weeks_with_promo: 2,
      promotions: 1,
      average_interval_weeks: null,
      average_discount_percent: 23.8,
    });
    expect(page.summary.chains).toEqual([
      expect.objectContaining({
        chain: { id: fx.makroChainId, name: 'Makro', kind: 'chain' },
        weeks_observed: 3,
        weeks_with_promo: 2,
      }),
    ]);
  });

  it('filters by mechanic, chain and period; paginates', async () => {
    const bundle = await history(
      superadmin,
      `&promo_type_id=${fx.promoTypeId}`,
    );
    expect(bundle.items).toHaveLength(1);
    expect(bundle.summary.weeks_with_promo).toBe(2);
    const second = await history(superadmin, '&page=2&page_size=1');
    expect(second.items[0]?.store.name).toBe('Makro Чиланзар');
    expect(second.meta).toMatchObject({ total: 2, total_pages: 2 });
    const lastWeek = await history(superadmin, '&weeks=1');
    expect(lastWeek.period.weeks.map((week) => week.number)).toEqual([51]);
    expect(lastWeek.items).toHaveLength(1);
    const chain = await history(
      superadmin,
      `&chain_id=${fx.photos.milkTashkent}`,
    );
    expect(chain.items).toEqual([]);
  });

  it('shows only own regions to a manager; a foreign region is 403', async () => {
    const own = await history(manager, '');
    expect(own.items.map((item) => item.store.name)).toEqual([
      'Makro Чиланзар',
    ]);
    expect(own.summary).toMatchObject({
      weeks_with_promo: 1,
      average_discount_percent: 14.2,
    });
    const foreign = await manager
      .get(
        `/promo-history?sku_id=${fx.skus.milk}&region_id=${ctx.fixtures.regions.samarkand}`,
      )
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body)).toMatchObject({
      code: ErrorCode.FORBIDDEN,
      details: { reason: 'region_not_allowed' },
    });
  });

  it('validates the query; unknown SKU is 404', async () => {
    for (const query of [
      '',
      '?sku_id=milk',
      `?sku_id=${fx.skus.milk}&weeks=0`,
    ]) {
      const invalid = await superadmin
        .get(`/promo-history${query}`)
        .expect(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(errorOf(invalid.body).code).toBe(ErrorCode.VALIDATION_FAILED);
    }
    await superadmin
      .get(`/promo-history?sku_id=${fx.photos.milkTashkent}`)
      .expect(HttpStatus.NOT_FOUND);
  });
});
