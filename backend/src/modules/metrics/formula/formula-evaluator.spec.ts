import {
  compileFormula,
  evaluateFormula,
  FormulaField,
  type FormulaRow,
} from './index';

const F = FormulaField;
const ROWS: FormulaRow[] = [
  {
    [F.CompetitorPrice]: 100,
    [F.SalesQty]: 2,
    [F.Found]: true,
    [F.IsPromo]: true,
  },
  { [F.CompetitorPrice]: 300, [F.SalesQty]: 1, [F.Found]: true },
  { [F.CompetitorPrice]: 200, [F.SalesQty]: 1, [F.Found]: true },
  { [F.CompetitorPrice]: 400, [F.SalesQty]: 1, [F.Found]: true },
  { [F.CompetitorPrice]: null, [F.SalesQty]: 5, [F.Found]: false },
];

const run = (source: string, rows: readonly FormulaRow[] = ROWS) =>
  evaluateFormula(compileFormula(source), rows);

describe('evaluateFormula (BE-5.16)', () => {
  it('aggregates skip rows where a numeric field they read is empty', () => {
    expect(run('SUM(competitor_price)')).toBe(1000);
    expect(run('COUNT()')).toBe(5);
    expect(run('SUM(sales_qty)')).toBe(10);
    expect(run('AVERAGE(competitor_price)')).toBe(250);
  });

  it('median: odd — the middle, even — the mean of the two middle values', () => {
    expect(run('MEDIAN(competitor_price)')).toBe(250);
    expect(run('MEDIAN(competitor_price, competitor_price < 400)')).toBe(200);
  });

  it('filters and COUNT with a condition', () => {
    expect(run('COUNT(found)')).toBe(4);
    expect(run('COUNT(AND(found, NOT(is_promo)))')).toBe(3);
    expect(run('SUM(competitor_price * sales_qty; is_promo)')).toBe(200);
    expect(
      run('MIN(competitor_price, OR(is_promo, competitor_price > 350))'),
    ).toBe(100);
  });

  it('empty sets: SUM and COUNT are 0, AVERAGE/MEDIAN/MIN/MAX are empty', () => {
    expect(run('SUM(competitor_price, competitor_price > 1000)')).toBe(0);
    expect(run('COUNT(competitor_price > 1000)')).toBe(0);
    for (const fn of ['AVERAGE', 'MEDIAN', 'MIN', 'MAX']) {
      expect(
        run(fn + '(competitor_price, competitor_price > 1000)'),
      ).toBeNull();
    }
  });

  it('division by zero empties the result, inside or outside an aggregate', () => {
    expect(run('SUM(sales_qty) / COUNT(competitor_price > 1000)')).toBeNull();
    expect(run('SUM(sales_qty / (competitor_price - 100))')).toBeNull();
    expect(run('IF(COUNT(found) > 0, SUM(sales_qty), 1 / 0)')).toBe(10);
  });

  it('IF, ROUND (half away from zero), ABS, unary minus and precedence', () => {
    expect(run('ROUND(SUM(competitor_price) / 3, 2)')).toBe(333.33);
    expect(run('ROUND(-SUM(sales_qty) / 4, 0)')).toBe(-3);
    expect(run('ROUND(1.005 + COUNT() * 0, 2)')).toBe(1.01);
    expect(run('ABS(-SUM(sales_qty))')).toBe(10);
    expect(run('1 + 2 * COUNT() - 4 / 2')).toBe(9);
    expect(
      run('SUM(IF(is_promo, competitor_price / 2, competitor_price))'),
    ).toBe(950);
  });

  it('a missing boolean field reads as FALSE; comparisons count as 1/0', () => {
    expect(run('SUM(is_analog)')).toBe(0);
    expect(run('SUM(competitor_price >= 200)')).toBe(3);
  });

  it('NA() gives an empty result', () => {
    expect(
      run('IF(COUNT(found) >= 5, MEDIAN(competitor_price, found), NA())'),
    ).toBeNull();
    expect(
      run('IF(COUNT(found) >= 3, MEDIAN(competitor_price, found), NA())'),
    ).toBe(250);
  });

  it('no rows at all', () => {
    expect(run('SUM(our_price) / SUM(competitor_price)', [])).toBeNull();
    expect(run('COUNT()', [])).toBe(0);
  });
});
