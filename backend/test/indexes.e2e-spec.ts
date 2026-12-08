import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { WaveSource } from '../src/modules/indexes/domain/index-wave';
import { CategoryReportSchema } from '../src/modules/indexes/dto/category-report.dto';
import {
  BasketIndexesSchema,
  IndexReportSchema,
} from '../src/modules/indexes/dto/index-report.dto';
import { W49_PI } from './fixtures/indexes-fixture';
import { adminHttp, errorOf } from './utils/admin-http';
import { DB_TEST_TIMEOUT_MS } from './utils/create-db-test-app';
import {
  createIndexesTestApp,
  getOk,
  type IndexesTestApp,
  UNKNOWN_ID,
} from './utils/indexes-setup';

const DIGITS = 9;

describe('Indexes: PI by slices, baskets, category and KM reports (BE-11.01, BE-11.05, e2e)', () => {
  let t: IndexesTestApp;
  const http = adminHttp(() => t.ctx);

  beforeAll(async () => {
    t = await createIndexesTestApp();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await t.ctx.close();
  });

  describe('GET /indexes (BE-11.01)', () => {
    it('PI by chain with coverage and analog share; same value as /admin/pi', async () => {
      const report = IndexReportSchema.parse(
        await getOk(t, `/indexes?wave_id=${t.fixture.approvedWave}`, t.manager),
      );
      expect(report.wave.source).toBe(WaveSource.Collected);
      const [makro] = report.items;
      expect(makro?.pi).toBeCloseTo(W49_PI, DIGITS);
      expect(makro).toMatchObject({
        found: 3,
        total: 5,
        analog: 0,
        analog_share: 0,
      });
    });

    it('slices by region, category and KM; exact-only filter', async () => {
      const byCategory = IndexReportSchema.parse(
        await getOk(
          t,
          `/indexes?wave_id=${t.fixture.approvedWave}&slice=chain_category&exact_only=true`,
        ),
      );
      expect(byCategory.exact_only).toBe(true);
      expect(
        byCategory.items.find(
          (item) => item.category_id === t.fixture.categoryIds.bread,
        ),
      ).toMatchObject({ pi: 1, found: 1, total: 2 });
      const byRegion = IndexReportSchema.parse(
        await getOk(
          t,
          `/indexes?wave_id=${t.fixture.approvedWave}&slice=chain_region`,
        ),
      );
      expect(byRegion.items[0]?.region_id).toBe(
        t.ctx.fixtures.regions.tashkent,
      );
    });

    it('an imported wave works like a collected one', async () => {
      const report = IndexReportSchema.parse(
        await getOk(t, `/indexes?wave_id=${t.w45}`),
      );
      expect(report.wave).toMatchObject({
        source: WaveSource.Imported,
        region_id: t.ctx.fixtures.regions.tashkent,
        number: 45,
      });
      expect(report.items).toHaveLength(3);
    });

    it('403 for a foreign region; 404 unknown wave; 422 bad query', async () => {
      const foreign = await http(
        'get',
        `/indexes?wave_id=${t.fixture.approvedWave}&region_id=${t.ctx.fixtures.regions.samarkand}`,
        t.manager,
      ).expect(HttpStatus.FORBIDDEN);
      expect(errorOf(foreign.body).code).toBe(ErrorCode.FORBIDDEN);
      await http('get', `/indexes?wave_id=${t.w45Samarkand}`, t.manager).expect(
        HttpStatus.FORBIDDEN,
      );
      await http('get', `/indexes?wave_id=${UNKNOWN_ID}`, t.superadmin).expect(
        HttpStatus.NOT_FOUND,
      );
      await http(
        'get',
        `/indexes?wave_id=${t.fixture.approvedWave}&slice=market`,
        t.superadmin,
      ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    });
  });

  describe('GET /indexes/baskets (BE-11.01)', () => {
    it('PI per chain and basket for a week, collected or imported', async () => {
      const w49 = BasketIndexesSchema.parse(
        await getOk(t, '/indexes/baskets?iso_year=2026&number=49'),
      );
      expect(w49.waves.map((wave) => wave.id)).toEqual([
        t.fixture.approvedWave,
      ]);
      expect(w49.items[0]?.pi).toBeCloseTo(W49_PI, DIGITS);
      const imported = BasketIndexesSchema.parse(
        await getOk(
          t,
          `/indexes/baskets?iso_year=2026&number=45&region_id=${t.ctx.fixtures.regions.tashkent}`,
          t.manager,
        ),
      );
      expect(imported.waves.map((wave) => wave.id)).toEqual([t.w45]);
      expect(imported.items).toHaveLength(3);
    });

    it('403 foreign region; 422 week half-given', async () => {
      await http(
        'get',
        `/indexes/baskets?region_id=${t.ctx.fixtures.regions.samarkand}`,
        t.manager,
      ).expect(HttpStatus.FORBIDDEN);
      await http('get', '/indexes/baskets?iso_year=2026', t.superadmin).expect(
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    });
  });

  describe('GET /indexes/report (BE-11.05)', () => {
    it('category × competitor: PI, coverage, cheaper / pricier / equal', async () => {
      const report = CategoryReportSchema.parse(
        await getOk(t, `/indexes/report?wave_id=${t.fixture.approvedWave}`),
      );
      const dairy = report.items.find(
        (item) => item.category_id === t.fixture.categoryIds.dairy,
      );
      expect(dairy).toMatchObject({
        found: 2,
        total: 3,
        cheaper: 1,
        pricier: 0,
        equal: 1,
      });
      const byKm = CategoryReportSchema.parse(
        await getOk(
          t,
          `/indexes/report?wave_id=${t.fixture.approvedWave}&by=km`,
        ),
      );
      expect(byKm.by).toBe('km');
      expect(byKm.items.length).toBeGreaterThan(0);
    });

    it('403 foreign region; 422 unknown grouping', async () => {
      await http(
        'get',
        `/indexes/report?wave_id=${t.fixture.approvedWave}&region_id=${t.ctx.fixtures.regions.samarkand}`,
        t.manager,
      ).expect(HttpStatus.FORBIDDEN);
      await http(
        'get',
        `/indexes/report?wave_id=${t.fixture.approvedWave}&by=brand`,
        t.superadmin,
      ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    });
  });
});
