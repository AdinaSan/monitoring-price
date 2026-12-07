import {
  type CompiledFormula,
  type ExcelRefs,
  FormulaField,
  formulaToExcel,
} from '../../metrics/formula';
import { columnRange } from '../xlsx/workbook';

/** Номера колонок основного листа (с нуля), как в шаблоне `upd.xlsx`. */
export const MAIN_COLUMNS = {
  ourPrice: 6,
  ourRegularPrice: 7,
  salesQty: 9,
  purchasePrice: 10,
  ourTurnover: 11,
  firstBlock: 12,
} as const;

/** Колонки внутри блока конкурента. */
export const BLOCK = {
  width: 6,
  price: 0,
  regularPrice: 1,
  comment: 2,
  photo: 3,
  turnover: 4,
  pi: 5,
} as const;

export function blockStart(index: number): number {
  return MAIN_COLUMNS.firstBlock + index * BLOCK.width;
}

/**
 * Где на основном листе лежат поля формулы для конкурента `block`. Поля, которых на листе нет
 * (аналог, промо, медиана…), не перечислены — формулу с ними живой не записать.
 */
export function blockRefs(
  block: number,
  rows: { first: number; last: number },
  options: { isBazaar: boolean; sheet?: string },
): { refs: ExcelRefs; available: ReadonlySet<FormulaField> } {
  const prefix = options.sheet === undefined ? '' : `'${options.sheet}'!`;
  const range = (column: number) =>
    prefix + columnRange(column, rows.first, rows.last);
  const start = blockStart(block);
  const price = range(start + BLOCK.price);
  const constant = (value: boolean) => `(ROW(${price})${value ? '>' : '<'}0)`;
  const map = new Map<FormulaField, string>([
    [FormulaField.OurPrice, range(MAIN_COLUMNS.ourPrice)],
    [FormulaField.CompetitorPrice, price],
    [FormulaField.SalesQty, range(MAIN_COLUMNS.salesQty)],
    [FormulaField.PurchasePrice, range(MAIN_COLUMNS.purchasePrice)],
    [FormulaField.RegularPrice, range(start + BLOCK.regularPrice)],
    [FormulaField.Found, `(${price}>0)`],
    [FormulaField.IsBazaar, constant(options.isBazaar)],
  ]);
  return {
    refs: {
      field: (field) => map.get(field) ?? '',
      rows: range(MAIN_COLUMNS.ourPrice),
    },
    available: new Set(map.keys()),
  };
}

/** Живая формула Excel, если все поля формулы есть на листе; иначе null — пишем значение. */
export function liveFormula(
  formula: CompiledFormula,
  target: { refs: ExcelRefs; available: ReadonlySet<FormulaField> },
): string | null {
  return formula.fields.every((field) => target.available.has(field))
    ? formulaToExcel(formula, target.refs)
    : null;
}
