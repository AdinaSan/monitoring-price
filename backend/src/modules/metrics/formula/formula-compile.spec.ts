import {
  compileFormula,
  FormulaError,
  FormulaIssue,
  FORMULA_MAX_LENGTH,
} from './index';

const NESTING = 200;

function issueOf(source: string) {
  try {
    compileFormula(source);
  } catch (error) {
    if (error instanceof FormulaError) return error.details;
    throw error;
  }
  return null;
}

describe('compileFormula checks formulas with a clear reason (BE-5.16)', () => {
  it.each([
    ['', FormulaIssue.Empty, 0, null],
    ['   ', FormulaIssue.Empty, 0, null],
    ['SUM(our_price) # 2', FormulaIssue.UnexpectedCharacter, 15, '#'],
    ['SUM(our_price', FormulaIssue.UnexpectedEnd, 13, null],
    ['SUM(our_price))', FormulaIssue.UnexpectedToken, 14, ')'],
    ['SUM(our_price) 2', FormulaIssue.UnexpectedToken, 15, '2'],
    ['SUM(price)', FormulaIssue.UnknownName, 4, 'price'],
    ['SUMIF(our_price)', FormulaIssue.UnknownFunction, 0, 'SUMIF'],
    ['SUM(our_price, found, found)', FormulaIssue.ArgumentCount, 0, 'SUM'],
    ['ROUND(SUM(our_price))', FormulaIssue.ArgumentCount, 0, 'ROUND'],
    ['our_price * 2', FormulaIssue.FieldOutsideAggregate, 0, 'our_price'],
    [
      'SUM(our_price) / sales_qty',
      FormulaIssue.FieldOutsideAggregate,
      17,
      'sales_qty',
    ],
    ['SUM(MAX(our_price))', FormulaIssue.NestedAggregate, 4, 'MAX'],
    ['1 + 2', FormulaIssue.NoAggregate, 2, null],
  ])('%j → %s', (source, issue, position, token) => {
    expect(issueOf(source)).toEqual({ issue, position, token });
  });

  it('limits length and nesting', () => {
    expect(issueOf('1'.repeat(FORMULA_MAX_LENGTH + 1))?.issue).toBe(
      FormulaIssue.TooLong,
    );
    const deep = '('.repeat(NESTING) + 'COUNT()' + ')'.repeat(NESTING);
    expect(issueOf(deep)?.issue).toBe(FormulaIssue.TooDeep);
  });

  it('accepts Excel-style input: lower-case functions, `;`, TRUE/FALSE', () => {
    const compiled = compileFormula(
      'sum(our_price * sales_qty; found) / Sum(competitor_price, TRUE)',
    );
    expect([...compiled.fields].sort()).toEqual([
      'competitor_price',
      'found',
      'our_price',
      'sales_qty',
    ]);
  });
});
