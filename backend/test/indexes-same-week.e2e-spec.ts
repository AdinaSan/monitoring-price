import { MarketStatus } from '../src/common/enums';
import {
  type BasketIndexesDto,
  BasketIndexesSchema,
  IndexReportSchema,
} from '../src/modules/indexes/dto/index-report.dto';
import {
  type TrendDto,
  TrendSchema,
} from '../src/modules/indexes/dto/index-trend.dto';
import { OUR, W49_PI } from './fixtures/indexes-fixture';
import {
  approveMarket,
  type SameWeekCollection,
  seedSameWeekCollection,
} from './fixtures/same-week-fixture';
import { DB_TEST_TIMEOUT_MS } from './utils/create-db-test-app';
import {
  createIndexesTestApp,
  getOk,
  type IndexesTestApp,
} from './utils/indexes-setup';

const DIGITS = 9;
const WEEK = 49;
/** Цены Makro во втором сборе W49: только молоко и кефир. */
const LATER_PRICES = [15_000, 10_000] as const;
const [MILK, KEFIR] = OUR;
const LATER_PI =
  ((MILK?.price ?? 0) * (MILK?.qty ?? 0) +
    (KEFIR?.price ?? 0) * (KEFIR?.qty ?? 0)) /
  (LATER_PRICES[0] * (MILK?.qty ?? 0) + LATER_PRICES[1] * (KEFIR?.qty ?? 0));

describe('Indexes: several collections of a basket in one ISO week (e2e)', () => {
  let t: IndexesTestApp;

  beforeAll(async () => {
    t = await createIndexesTestApp();
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await t.ctx.close();
  });

  const byBasket = async (official: boolean): Promise<BasketIndexesDto> =>
    BasketIndexesSchema.parse(
      await getOk(
        t,
        `/indexes/baskets?iso_year=2026&number=${String(WEEK)}&official=${String(official)}`,
      ),
    );
  const trendOf = async (query: string): Promise<TrendDto> =>
    TrendSchema.parse(
      await getOk(t, `/indexes/trend?basket_id=${t.fixture.basketId}&${query}`),
    );

  /** Таблица и тренд недели совпадают с PI одного сбора `waveId`, а не с суммой сборов. */
  async function expectWeekShows(
    waveId: string,
    official: boolean,
    expected: { pi: number; found: number },
  ): Promise<void> {
    const alone = IndexReportSchema.parse(
      await getOk(t, `/indexes?wave_id=${waveId}&official=${String(official)}`),
    );
    const week = await byBasket(official);
    expect(week.shown_wave_ids).toEqual([waveId]);
    expect(week.items).toHaveLength(1);
    expect(week.awaiting_approval).toEqual([]);
    const [item] = week.items;
    expect(item).toMatchObject({
      wave_id: waveId,
      starts_at: alone.wave.starts_at,
      ends_at: alone.wave.ends_at,
      found: expected.found,
      total: 5,
    });
    expect(item?.ends_at).not.toBeNull();
    expect(item?.pi).toBeCloseTo(expected.pi, DIGITS);
    expect(item?.pi).toBe(alone.items[0]?.pi);

    const trend = await trendOf(`official=${String(official)}`);
    const points = trend.points.filter((point) => point.number === WEEK);
    expect(points.map((point) => point.wave_ids)).toEqual([[waveId]]);
    expect(points[0]?.starts_at).toBe(alone.wave.starts_at);
    const items = trend.items.filter((entry) => entry.number === WEEK);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ found: expected.found, total: 5 });
    expect(items[0]?.pi).toBeCloseTo(expected.pi, DIGITS);
  }

  describe('the later collection has no prices yet', () => {
    let empty: SameWeekCollection;

    beforeAll(async () => {
      empty = await seedSameWeekCollection(t.ctx, t.fixture.approvedWave, {
        daysLater: 1,
        status: MarketStatus.NotStarted,
      });
    });

    it('the week shows the earlier one, official and draft', async () => {
      const expected = { pi: W49_PI, found: 3 };
      await expectWeekShows(t.fixture.approvedWave, true, expected);
      await expectWeekShows(t.fixture.approvedWave, false, expected);
    });

    it('the response still lists both collections of the week', async () => {
      const week = await byBasket(true);
      expect(new Set(week.waves.map((wave) => wave.id))).toEqual(
        new Set([t.fixture.approvedWave, empty.waveId]),
      );
    });
  });

  describe('both collections have prices', () => {
    let later: SameWeekCollection;

    beforeAll(async () => {
      later = await seedSameWeekCollection(t.ctx, t.fixture.approvedWave, {
        daysLater: 2,
        status: MarketStatus.Collected,
        prices: LATER_PRICES,
      });
    });

    it('not approved yet: draft shows the later one, official the earlier one', async () => {
      await expectWeekShows(later.waveId, false, { pi: LATER_PI, found: 2 });
      await expectWeekShows(t.fixture.approvedWave, true, {
        pi: W49_PI,
        found: 3,
      });
    });

    it('approved: official shows the later one', async () => {
      await approveMarket(t.ctx, later.taskId);
      await expectWeekShows(later.waveId, true, { pi: LATER_PI, found: 2 });
    });
  });

  describe('weeks without prices and the trend limit', () => {
    let current: SameWeekCollection;

    beforeAll(async () => {
      const w51 = await trendOf('limit=1');
      current = await seedSameWeekCollection(
        t.ctx,
        w51.points[0]?.wave_ids[0] ?? '',
        { daysLater: 1, status: MarketStatus.NotStarted },
      );
    });

    it('no collection has prices: the latest started one, also without items', async () => {
      const week = BasketIndexesSchema.parse(
        await getOk(t, '/indexes/baskets?iso_year=2026&number=51'),
      );
      expect(week.waves).toHaveLength(2);
      expect(week.items).toEqual([]);
      expect(week.shown_wave_ids).toEqual([current.waveId]);
    });

    it('a chain without approved stores is listed as awaiting approval, not lost', async () => {
      const path = '/indexes/baskets?iso_year=2026&number=51';
      const week = BasketIndexesSchema.parse(await getOk(t, path));
      expect(week.awaiting_approval).toHaveLength(1);
      expect(week.awaiting_approval[0]).toMatchObject({
        basket_id: t.fixture.basketId,
        markets: 1,
      });
      const draft = BasketIndexesSchema.parse(
        await getOk(t, `${path}&official=false`),
      );
      expect(draft.awaiting_approval).toEqual([]);
      expect(draft.items[0]?.chain_id).toBe(
        week.awaiting_approval[0]?.chain_id,
      );
      // W50 собрана только в Ташкенте: в другом регионе ждать нечего.
      const other = BasketIndexesSchema.parse(
        await getOk(
          t,
          `/indexes/baskets?iso_year=2026&number=50&region_id=${t.ctx.fixtures.regions.samarkand}`,
        ),
      );
      expect(other.awaiting_approval).toEqual([]);
    });

    it('`limit` counts weeks, not collections', async () => {
      const numbers = async (limit: number) =>
        (await trendOf(`limit=${String(limit)}`)).points.map(
          (point) => point.number,
        );
      expect(await numbers(1)).toEqual([51]);
      expect(await numbers(3)).toEqual([49, 50, 51]);
      expect(await numbers(4)).toEqual([45, 49, 50, 51]);
      const trend = await trendOf('limit=3');
      expect(trend.items.find((item) => item.number === WEEK)?.pi).toBeCloseTo(
        LATER_PI,
        DIGITS,
      );
    });
  });
});
