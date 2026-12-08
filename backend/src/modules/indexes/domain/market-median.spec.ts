import { STANDARD_METRICS } from '../../metrics/defaults/standard-metrics';
import { type CompiledFormula, compileFormula } from '../../metrics/formula';
import {
  medianIndexes,
  type MedianFormulas,
  skuMarkets,
} from './market-median';
import { piRow } from './pi-row.fixture';

function standard(code: string): CompiledFormula {
  const metric = STANDARD_METRICS.find((candidate) => candidate.code === code);
  if (metric === undefined) throw new Error(`No standard metric ${code}`);
  return compileFormula(metric.formula);
}

const formulas: MedianFormulas = {
  median: standard('market_median'),
  min: standard('min_price'),
  max: standard('max_price'),
  piMedian: standard('pi_median'),
};

const prices = (sku: string, our: number, list: readonly (number | null)[]) =>
  list.map((price, index) =>
    piRow(
      `chain-${String(index)}`,
      sku,
      { our, competitor: price, qty: 10 },
      { bazaar: index === 0 },
    ),
  );

describe('market median per SKU (BE-11.02, Q-41)', () => {
  it('even count — mean of the two middle prices; bazaars count (ТЗ example)', () => {
    const [market] = skuMarkets(
      prices('milk', 14000, [13_900, 14_500, 14_900, 15_900]),
      formulas,
    );
    expect(market).toMatchObject({
      median: 14_700,
      minPrice: 13_900,
      maxPrice: 15_900,
      found: 4,
      total: 4,
      ourPrice: 14000,
    });
  });

  it('odd count — the middle price', () => {
    const [market] = skuMarkets(
      prices('milk', 14000, [15_000, 13_000, 14_000]),
      formulas,
    );
    expect(market?.median).toBe(14_000);
  });

  it('fewer than 3 competitors found — no median, min and max still shown', () => {
    const [market] = skuMarkets(
      prices('milk', 14000, [15_000, 13_000, null]),
      formulas,
    );
    expect(market).toMatchObject({
      median: null,
      minPrice: 13_000,
      maxPrice: 15_000,
      found: 2,
      total: 3,
    });
  });

  it('PI to median: Σ(our × Q) / Σ(median × Q) over SKUs with a median, one row per SKU', () => {
    const rows = [
      ...prices('a', 10_000, [9_000, 10_000, 11_000, 12_000, 13_000]),
      ...prices('b', 5_000, [6_000, 6_000, 6_000]),
      ...prices('c', 7_000, [7_000, null, null]),
    ];
    const markets = skuMarkets(rows, formulas);
    const [region, all] = medianIndexes(markets, formulas.piMedian);
    const expected = (10_000 * 10 + 5_000 * 10) / (11_000 * 10 + 6_000 * 10);
    expect(region).toMatchObject({ regionId: 'tashkent', withMedian: 2 });
    expect(region?.value).toBeCloseTo(expected, 12);
    expect(all).toMatchObject({ regionId: null, total: 3, withMedian: 2 });
  });

  it('our price — the most frequent among competitor rows (zonal stores differ)', () => {
    const rows = [
      ...prices('milk', 14_000, [13_000, 14_000]),
      piRow('bazaar', 'milk', { our: 13_500, competitor: 12_000, qty: 10 }),
    ];
    expect(skuMarkets(rows, formulas)[0]?.ourPrice).toBe(14_000);
  });
});
