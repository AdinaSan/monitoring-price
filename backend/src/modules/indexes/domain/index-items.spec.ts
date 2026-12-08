import { STANDARD_METRICS } from '../../metrics/defaults/standard-metrics';
import { type CompiledFormula, compileFormula } from '../../metrics/formula';
import { SliceDimension } from '../../pi/domain/metric-slices';
import { exactMatchesOnly } from './exact-match';
import { comparisonItems, indexItems } from './index-items';
import { piRow } from './pi-row.fixture';

function standard(code: string): CompiledFormula {
  const metric = STANDARD_METRICS.find((candidate) => candidate.code === code);
  if (metric === undefined) throw new Error(`No standard metric ${code}`);
  return compileFormula(metric.formula);
}

const formulas = {
  pi: standard('pi'),
  analogShare: standard('analog_share'),
  cheaper: standard('cheaper_count'),
  pricier: standard('pricier_count'),
  equal: standard('equal_count'),
};

const rows = [
  piRow(
    'makro',
    'milk',
    { our: 10_000, competitor: 11_000, qty: 10 },
    { categoryId: 'dairy', kmNumber: 1 },
  ),
  piRow(
    'makro',
    'kefir',
    { our: 8_000, competitor: 8_000, qty: 20 },
    { categoryId: 'dairy', kmNumber: 1, analog: true },
  ),
  piRow(
    'makro',
    'bread',
    { our: 5_000, competitor: 4_000, qty: 30 },
    { categoryId: 'bread', kmNumber: 2 },
  ),
  piRow(
    'makro',
    'salt',
    { our: 3_000, competitor: null, qty: 40 },
    { categoryId: 'bread', kmNumber: 2 },
  ),
];

describe('index slices (BE-11.01, BE-11.05)', () => {
  it('PI, coverage «N of M» and analog share per chain', () => {
    const [item] = indexItems(rows, [SliceDimension.Chain], formulas);
    const pi =
      (10_000 * 10 + 8_000 * 20 + 5_000 * 30) /
      (11_000 * 10 + 8_000 * 20 + 4_000 * 30);
    expect(item?.pi).toBeCloseTo(pi, 12);
    expect(item).toMatchObject({
      chainId: 'makro',
      regionId: null,
      found: 3,
      total: 4,
      analog: 1,
    });
    expect(item?.analogShare).toBeCloseTo(1 / 3, 12);
  });

  it('«only exact matches» drops analog prices but keeps the SKU in M', () => {
    const [item] = indexItems(
      exactMatchesOnly(rows),
      [SliceDimension.Chain],
      formulas,
    );
    expect(item).toMatchObject({
      found: 2,
      total: 4,
      analog: 0,
      analogShare: 0,
    });
    expect(item?.pi).toBeCloseTo(
      (10_000 * 10 + 5_000 * 30) / (11_000 * 10 + 4_000 * 30),
      12,
    );
  });

  it('category report: PI and cheaper / pricier / equal counts per category', () => {
    const items = comparisonItems(
      rows,
      [SliceDimension.Chain, SliceDimension.Category],
      formulas,
    );
    expect(items.find((item) => item.categoryId === 'dairy')).toMatchObject({
      found: 2,
      total: 2,
      cheaper: 1,
      pricier: 0,
      equal: 1,
    });
    expect(items.find((item) => item.categoryId === 'bread')).toMatchObject({
      pi: 5_000 / 4_000,
      found: 1,
      total: 2,
      pricier: 1,
    });
  });

  it('KM report slices by KM number', () => {
    const items = comparisonItems(
      rows,
      [SliceDimension.Chain, SliceDimension.Km],
      formulas,
    );
    expect(items.map((item) => item.kmNumber)).toEqual([1, 2]);
  });
});
