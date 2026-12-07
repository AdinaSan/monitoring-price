import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  compileFormula,
  evaluateFormula,
  FormulaField,
  type FormulaRow,
} from './index';

/** Эталон `docs/Эталон файла мониторинга upd.xlsx` (Q-47): PI Havas 0,98947, Baraka 0,95040. */
const FIXTURE = join(
  __dirname,
  '../../../../test/fixtures/excel/reference-upd',
);
const PI_FORMULA =
  'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)';
const DIGITS = 9;
const AGREED_DIGITS = 5;

const BasketItems = z.array(
  z.object({
    sap_code: z.string(),
    sales_qty: z.number(),
    our_price: z.number(),
  }),
);
const CompetitorPrices = z.array(
  z.object({
    sap_code: z.string(),
    competitor: z.string(),
    shelf_price: z.number().nullable(),
    found: z.boolean(),
  }),
);
const ExpectedPi = z.object({
  overall: z.array(
    z.object({ competitor: z.string(), excel_value: z.number() }),
  ),
});

function load<T>(file: string, schema: z.ZodType<T>): T {
  return schema.parse(JSON.parse(readFileSync(join(FIXTURE, file), 'utf8')));
}

const basket = load('basket_items.json', BasketItems);
const prices = load('competitor_prices.json', CompetitorPrices);
const expected = load('expected_pi.json', ExpectedPi);

function rowsOf(competitor: string): FormulaRow[] {
  return basket.map((item) => {
    const price = prices.find(
      (entry) =>
        entry.competitor === competitor && entry.sap_code === item.sap_code,
    );
    const found = price?.found === true;
    return {
      [FormulaField.OurPrice]: item.our_price,
      [FormulaField.SalesQty]: item.sales_qty,
      [FormulaField.CompetitorPrice]: found
        ? (price.shelf_price ?? null)
        : null,
      [FormulaField.Found]: found,
    };
  });
}

describe('PI formula on the reference file (BE-5.16)', () => {
  const formula = compileFormula(PI_FORMULA);

  it.each(
    expected.overall.map(
      (item) => [item.competitor, item.excel_value] as const,
    ),
  )('%s matches Excel', (competitor, excelValue) => {
    expect(evaluateFormula(formula, rowsOf(competitor))).toBeCloseTo(
      excelValue,
      DIGITS,
    );
  });

  it('the reference values are the ones agreed with pricing (Q-47)', () => {
    const byCompetitor = new Map(
      expected.overall.map((item) => [item.competitor, item.excel_value]),
    );
    expect(byCompetitor.get('havas')).toBeCloseTo(0.98947, AGREED_DIGITS);
    expect(byCompetitor.get('baraka')).toBeCloseTo(0.9504, AGREED_DIGITS);
  });
});
