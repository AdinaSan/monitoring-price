import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { WidgetCatalogSchema } from '../src/modules/widgets/catalog/widget-catalog.dto';
import { BasketCostWidgetSchema } from '../src/modules/widgets/types/basket-cost/basket-cost.dto';
import { CategoryPricesWidgetSchema } from '../src/modules/widgets/types/category-prices/category-prices.dto';
import { CompetitorPromosWidgetSchema } from '../src/modules/widgets/types/competitor-promos/competitor-promos.dto';
import { PromoShareWidgetSchema } from '../src/modules/widgets/types/promo-share/promo-share.dto';
import { RegionComparisonWidgetSchema } from '../src/modules/widgets/types/region-comparison/region-comparison.dto';
import { SkuChainPricesWidgetSchema } from '../src/modules/widgets/types/sku-chain-prices/sku-chain-prices.dto';
import { SkuPriceHistoryWidgetSchema } from '../src/modules/widgets/types/sku-price-history/sku-price-history.dto';
import { TopRisersWidgetSchema } from '../src/modules/widgets/types/top-risers/top-risers.dto';
import {
  WidgetEmptyReason,
  WidgetType,
} from '../src/modules/widgets/widget.enums';
import { OperatorVisitsWidgetSchema } from '../src/modules/widgets/types/operator-visits/operator-visits.dto';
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

describe('Widgets: catalog, prices, baskets (BE-7.04, e2e, PGlite)', () => {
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

  const body = async (
    client: typeof superadmin,
    path: string,
  ): Promise<unknown> =>
    (await client.get(`/widgets/${path}`).expect(HttpStatus.OK)).body;

  it('requires a session and lists the catalogue', async () => {
    await request(ctx.app.getHttpServer())
      .get(`${ADMIN_API}/widgets/top_risers`)
      .expect(HttpStatus.UNAUTHORIZED);
    const catalog = WidgetCatalogSchema.parse(
      (await manager.get('/widgets').expect(HttpStatus.OK)).body,
    );
    expect(catalog.items.map((item) => item.type)).toEqual(
      Object.values(WidgetType),
    );
    expect(
      catalog.items.find((item) => item.type === WidgetType.CompetitorPromos),
    ).toMatchObject({
      title_key: 'widgets.competitor_promos.title',
      sizes: ['half', 'full'],
      endpoint: '/api/v1/admin/widgets/competitor_promos',
    });
  });

  it('shows the SKU price history by chain and week', async () => {
    const all = SkuPriceHistoryWidgetSchema.parse(
      await body(superadmin, `sku_price_history?sku_id=${fx.skus.milk}`),
    );
    expect(all.weeks.map((week) => week.number)).toEqual([49, 50, 51]);
    expect(all.series).toHaveLength(1);
    expect(all.series[0]).toMatchObject({
      prices: [13_000, 14_500, 14_500],
      promo: [false, true, true],
      first_price: 13_000,
      last_price: 14_500,
      change_percent: 11.5,
    });
    const own = SkuPriceHistoryWidgetSchema.parse(
      await body(manager, `sku_price_history?sku_id=${fx.skus.milk}&weeks=2`),
    );
    expect(own.series[0]?.prices).toEqual([14_500, 14_000]);
  });

  it('compares the SKU price across chains in the latest wave', async () => {
    const data = SkuChainPricesWidgetSchema.parse(
      await body(superadmin, `sku_chain_prices?sku_id=${fx.skus.milk}`),
    );
    expect(data.wave?.number).toBe(51);
    expect(data.chains).toEqual([
      expect.objectContaining({
        price: 14_500,
        min_price: 14_000,
        max_price: 15_000,
        stores: 2,
        promo_stores: 1,
      }),
    ]);
    expect(data.median_price).toBeNull();
  });

  it('ranks top risers and category changes against the previous wave', async () => {
    const risers = TopRisersWidgetSchema.parse(
      await body(superadmin, 'top_risers?iso_year=2026&number=50'),
    );
    expect(
      risers.items.map((item) => [item.sku.id, item.change_percent]),
    ).toEqual([
      [fx.skus.kefir, 12.5],
      [fx.skus.milk, 11.5],
    ]);
    expect(risers.items[0]).toMatchObject({
      previous_price: 8_000,
      current_price: 9_000,
      stores: 1,
    });
    const latest = TopRisersWidgetSchema.parse(
      await body(superadmin, 'top_risers'),
    );
    expect(latest.items).toEqual([]);
    expect(latest.empty_reason).toBe(WidgetEmptyReason.NoPriceRise);
    expect(risers.empty_reason).toBeNull();
    const categories = CategoryPricesWidgetSchema.parse(
      await body(manager, 'category_prices?iso_year=2026&number=50'),
    );
    expect(categories.categories).toHaveLength(1);
    expect(categories.categories[0]).toMatchObject({
      category: { id: fx.categoryIds.dairy, name_ru: 'Молочные продукты' },
      skus: 2,
      change_percent: 12,
      rising: 2,
      falling: 0,
    });
  });

  it('sums the basket cost by wave and compares regions on common SKUs', async () => {
    const cost = BasketCostWidgetSchema.parse(
      await body(superadmin, 'basket_cost'),
    );
    expect(cost.baskets).toHaveLength(1);
    expect(cost.baskets[0]?.points).toEqual([
      { cost: 26_000, skus_found: 3, skus_total: 5 },
      { cost: 23_500, skus_found: 2, skus_total: 5 },
      { cost: 34_500, skus_found: 2, skus_total: 5 },
    ]);
    const regions = RegionComparisonWidgetSchema.parse(
      await body(superadmin, 'region_comparison'),
    );
    expect(regions.baskets[0]?.common_skus).toBe(1);
    expect(
      regions.baskets[0]?.regions.map((item) => [item.region.id, item.cost]),
    ).toEqual([
      [ctx.fixtures.regions.samarkand, 15_000],
      [ctx.fixtures.regions.tashkent, 14_000],
    ]);
    const own = RegionComparisonWidgetSchema.parse(
      await body(manager, 'region_comparison'),
    );
    expect(own.baskets[0]?.regions.map((item) => item.region.id)).toEqual([
      ctx.fixtures.regions.tashkent,
    ]);
  });

  it('counts the promo share and the competitor promo grid', async () => {
    const share = PromoShareWidgetSchema.parse(
      await body(superadmin, 'promo_share'),
    );
    expect(share.total).toEqual({
      rows: 3,
      promo_rows: 1,
      share_percent: 33.3,
    });
    const promos = CompetitorPromosWidgetSchema.parse(
      await body(
        superadmin,
        `competitor_promos?sku_id=${fx.skus.milk}&limit=1`,
      ),
    );
    expect(promos.grid[0]?.cells).toEqual(['regular', 'promo', 'promo']);
    expect(promos.episodes).toHaveLength(1);
    expect(promos.episodes_total).toBe(2);
    expect(promos.summary).toMatchObject({
      weeks_with_promo: 2,
      promotions: 1,
    });
  });

  it('says why a widget is empty', async () => {
    const reason = async (path: string) =>
      TopRisersWidgetSchema.parse(await body(superadmin, path)).empty_reason;
    expect(await reason('top_risers?iso_year=2020&number=1')).toBe(
      WidgetEmptyReason.NoCollections,
    );
    expect(await reason('top_risers?iso_year=2026&number=49')).toBe(
      WidgetEmptyReason.NoEarlierCollection,
    );
    expect(
      await reason('top_risers?iso_year=2026&number=50&compare=month'),
    ).toBe(WidgetEmptyReason.NoEarlierCollection);
    const visits = OperatorVisitsWidgetSchema.parse(
      await body(superadmin, 'operator_visits?iso_year=2020&number=1'),
    );
    expect(visits.empty_reason).toBe(WidgetEmptyReason.NoCollections);
  });

  it('enforces the region scope, validates filters, 404 for unknown SKU or type', async () => {
    const foreign = await manager
      .get(`/widgets/promo_share?region_id=${ctx.fixtures.regions.samarkand}`)
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body)).toMatchObject({
      code: ErrorCode.FORBIDDEN,
      details: { reason: 'region_not_allowed' },
    });
    await manager
      .get(
        `/widgets/sku_price_history?sku_id=${fx.skus.milk}&region_id=${ctx.fixtures.regions.samarkand}`,
      )
      .expect(HttpStatus.FORBIDDEN);
    for (const path of [
      'sku_price_history',
      'top_risers?limit=0',
      'top_risers?compare=year',
      'basket_cost?weeks=500',
      'promo_share?iso_year=2026',
    ]) {
      const invalid = await superadmin
        .get(`/widgets/${path}`)
        .expect(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(errorOf(invalid.body).code).toBe(ErrorCode.VALIDATION_FAILED);
    }
    await superadmin
      .get(`/widgets/sku_chain_prices?sku_id=${fx.photos.milkTashkent}`)
      .expect(HttpStatus.NOT_FOUND);
    await superadmin
      .get('/widgets/unknown_widget')
      .expect(HttpStatus.NOT_FOUND);
  });
});
