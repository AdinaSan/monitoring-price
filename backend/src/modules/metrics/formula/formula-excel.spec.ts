import { compileFormula, formulaToExcel, type ExcelRefs } from './index';

const COLUMNS: Readonly<Record<string, string>> = {
  our_price: 'L',
  competitor_price: 'M',
  sales_qty: 'G',
  found: 'P',
  is_promo: 'S',
};
const FIRST_ROW = 4;
const LAST_ROW = 104;

function range(column: string): string {
  return ['$', column, '$', FIRST_ROW, ':$', column, '$', LAST_ROW].join('');
}

const refs: ExcelRefs = {
  field: (field) => range(COLUMNS[field] ?? 'Z'),
  rows: range('A'),
};
const excel = (source: string) => formulaToExcel(compileFormula(source), refs);

const L = range('L');
const M = range('M');
const G = range('G');
const P = range('P');
const S = range('S');

describe('formulaToExcel writes the same formula as live Excel (BE-5.16)', () => {
  it('PI: filtered SUMs with ISNUMBER guards, errors as an empty cell', () => {
    const sum = (price: string) =>
      `SUM(IF((${P}<>0)*ISNUMBER(${price})*ISNUMBER(${G}),(${price}*${G})))`;
    expect(
      excel(
        'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)',
      ),
    ).toBe(`IFERROR((${sum(L)}/${sum(M)}),"")`);
  });

  it('MIN/MAX of an empty set become an error (empty), like the backend', () => {
    expect(excel('MIN(competitor_price)')).toBe(
      `IFERROR(IF(SUM(IF(ISNUMBER(${M}),1,0))=0,NA(),MIN(IF(ISNUMBER(${M}),${M}))),"")`,
    );
  });

  it('COUNT, element-wise AND/OR/NOT, IF and ROUND', () => {
    expect(excel('COUNT()')).toBe(
      `IFERROR(SUM(IF(ROW(${range('A')})>0,1,0)),"")`,
    );
    expect(excel('COUNT(AND(found, NOT(is_promo)))')).toBe(
      `IFERROR(SUM(IF((((${P}<>0)*((${S}=0)<>0)=1)<>0),1,0)),"")`,
    );
    expect(excel('ROUND(AVERAGE(IF(is_promo, competitor_price, 0)), 2)')).toBe(
      `IFERROR(ROUND(AVERAGE(IF(ISNUMBER(${M}),IF(${S},${M},0))),2),"")`,
    );
  });
});
