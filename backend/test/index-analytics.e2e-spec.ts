import { HttpStatus } from '@nestjs/common';
import { WaveSource } from '../src/modules/indexes/domain/index-wave';
import {
  ContributionsSchema,
  TrendSchema,
} from '../src/modules/indexes/dto/index-trend.dto';
import { MarketMedianSchema } from '../src/modules/indexes/dto/market-median.dto';
import { SKU, W45_MAKRO_PI, W49_PI } from './fixtures/indexes-fixture';
import { adminHttp } from './utils/admin-http';
import { DB_TEST_TIMEOUT_MS } from './utils/create-db-test-app';
import {
  createIndexesTestApp,
  getOk,
  type IndexesTestApp,
  UNKNOWN_ID,
} from './utils/indexes-setup';

const DIGITS = 9;

describe('Indexes: trend, SKU contribution, market median (BE-11.02, BE-11.04, e2e)', () => {
  let t: IndexesTestApp;
  const http = adminHttp(() => t.ctx);

  beforeAll(async () => {
    t = await createIndexesTestApp();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await t.ctx.close();
  });

  describe('GET /indexes/trend (BE-11.04)', () => {
    it('imported weeks start the trend; PI per chain per week', async () => {
      const trend = TrendSchema.parse(
        await getOk(
          t,
          `/indexes/trend?basket_id=${t.fixture.basketId}&region_id=${t.ctx.fixtures.regions.tashkent}`,
          t.manager,
        ),
      );
      expect(trend.points.map((point) => [point.number, point.source])).toEqual(
        [
          [45, WaveSource.Imported],
          [49, WaveSource.Collected],
          [50, WaveSource.Collected],
          [51, WaveSource.Collected],
        ],
      );
      const makroW45 = trend.items.find(
        (item) => item.number === 45 && item.found === 2,
      );
      expect(makroW45?.pi).toBeCloseTo(W45_MAKRO_PI, DIGITS);
      const w49 = trend.items.filter((item) => item.number === 49);
      expect(w49[0]?.pi).toBeCloseTo(W49_PI, DIGITS);
    });

    it('403 foreign region; 404 unknown basket; 422 bad limit', async () => {
      await http(
        'get',
        `/indexes/trend?basket_id=${t.fixture.basketId}&region_id=${t.ctx.fixtures.regions.samarkand}`,
        t.manager,
      ).expect(HttpStatus.FORBIDDEN);
      await http(
        'get',
        `/indexes/trend?basket_id=${UNKNOWN_ID}`,
        t.superadmin,
      ).expect(HttpStatus.NOT_FOUND);
      await http(
        'get',
        `/indexes/trend?basket_id=${t.fixture.basketId}&limit=0`,
        t.superadmin,
      ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    });
  });

  describe('GET /indexes/contributions (BE-11.04)', () => {
    it('SKUs by contribution; contributions sum to PI − 1', async () => {
      const result = ContributionsSchema.parse(
        await getOk(
          t,
          `/indexes/contributions?wave_id=${t.fixture.approvedWave}`,
        ),
      );
      const [top] = result.items;
      expect(top?.sku.code).toBe(SKU.milk);
      expect(top?.contribution).toBeCloseTo(-10_000 / 440_000, DIGITS);
      expect(top?.sales_volume).toBe(10);
      const sum = result.items.reduce(
        (total, item) => total + item.contribution,
        0,
      );
      expect(sum).toBeCloseTo((result.chains[0]?.pi ?? 0) - 1, DIGITS);
    });

    it('403 foreign imported wave; 422 bad limit', async () => {
      await http(
        'get',
        `/indexes/contributions?wave_id=${t.w45Samarkand}`,
        t.manager,
      ).expect(HttpStatus.FORBIDDEN);
      await http(
        'get',
        `/indexes/contributions?wave_id=${t.w45}&limit=1000`,
        t.superadmin,
      ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    });
  });

  describe('GET /indexes/market-median (BE-11.02)', () => {
    it('median, min, max per SKU and PI to median', async () => {
      const result = MarketMedianSchema.parse(
        await getOk(t, `/indexes/market-median?wave_id=${t.w45}`, t.manager),
      );
      const milk = result.items.find((item) => item.sku.code === SKU.milk);
      expect(milk).toMatchObject({
        median: 12_500,
        min_price: 11_000,
        max_price: 13_000,
        our_price: 12_000,
        competitors_found: 3,
        competitors_total: 3,
      });
      expect(milk?.deviation_from_median).toBeCloseTo(
        12_000 / 12_500 - 1,
        DIGITS,
      );
      const kefir = result.items.find((item) => item.sku.code === SKU.kefir);
      expect(kefir).toMatchObject({ median: null, min_price: 8_500 });
      const all = result.pi_to_median.find((index) => index.region_id === null);
      expect(all).toMatchObject({ skus_with_median: 1, skus_total: 2 });
      expect(all?.value).toBeCloseTo(12_000 / 12_500, DIGITS);
      expect(result.meta.total).toBe(2);
    });

    it('filters and pages', async () => {
      const only = MarketMedianSchema.parse(
        await getOk(
          t,
          `/indexes/market-median?wave_id=${t.w45}&only_with_median=true&search=00005&page_size=1`,
        ),
      );
      expect(only.items.map((item) => item.sku.code)).toEqual([SKU.milk]);
      expect(only.meta).toMatchObject({ total: 1, page_size: 1 });
    });

    it('403 foreign imported wave; 422 bad page size', async () => {
      await http(
        'get',
        `/indexes/market-median?wave_id=${t.w45Samarkand}`,
        t.manager,
      ).expect(HttpStatus.FORBIDDEN);
      await http(
        'get',
        `/indexes/market-median?wave_id=${t.w45}&page_size=0`,
        t.superadmin,
      ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    });
  });
});
