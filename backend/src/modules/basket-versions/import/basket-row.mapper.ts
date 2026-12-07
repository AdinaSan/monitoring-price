import type { XlsxCell } from '../../../common/xlsx/xlsx.types';
import type { CellOutcome } from '../../imports/cells/cell-outcome';
import {
  readDate,
  readNumber,
  readText,
} from '../../imports/cells/cell-parsers';
import {
  cellLocation,
  type DataRow,
  type ImportTable,
} from '../../imports/columns/import-table';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import { BASKET_ITEM_LIMITS } from '../basket-versions.constants';
import { BasketImportColumn as C } from './basket-import.columns';
import type { StorePriceValue } from './store-price-columns';

/** Строка файла корзины после разбора ячеек (без проверки справочника). */
export interface MappedBasketRow {
  readonly rowNumber: number;
  readonly code: string | null;
  readonly name: string | null;
  readonly our_price: number | null;
  readonly our_regular_price: number | null;
  readonly our_promo_until: string | null;
  readonly sales_volume: number | null;
  readonly purchase_price: number | null;
  /** Цены магазинов Korzinka из колонок с их кодами (заполняет сервис загрузки). */
  readonly store_prices: readonly StorePriceValue[];
  readonly issues: readonly ImportIssue[];
}

/** Цена в файле корзины: целые сум больше нуля. */
export const PRICE_RULE = {
  sign: 'positive',
  integer: true,
  max: BASKET_ITEM_LIMITS.PRICE_MAX,
} as const;

const SALES_VOLUME = {
  sign: 'non_negative',
  scale: BASKET_ITEM_LIMITS.SALES_VOLUME_SCALE,
  max: BASKET_ITEM_LIMITS.SALES_VOLUME_MAX,
} as const;

const PURCHASE_PRICE = {
  sign: 'non_negative',
  scale: BASKET_ITEM_LIMITS.PURCHASE_PRICE_SCALE,
  max: BASKET_ITEM_LIMITS.PURCHASE_PRICE_MAX,
} as const;

const REQUIRED: ReadonlySet<C> = new Set([
  C.SapCode,
  C.OurPrice,
  C.SalesVolume,
]);

/**
 * Разбор ячеек строки: цены — целые сум > 0, объём — ≥ 0 с 3 знаками (весовой товар),
 * закуп — ≥ 0 с 4 знаками; 0 или пусто в закупе — «SAP не отдал себестоимость»: null
 * и предупреждение (Q-35). #N/A и 9999-12-31 — «нет значения».
 */
export function mapBasketRow(
  row: DataRow<C>,
  table: ImportTable<C>,
): MappedBasketRow {
  const issues: ImportIssue[] = [];
  const read = <T>(
    key: C,
    parse: (cell: XlsxCell) => CellOutcome<T | null>,
  ): T | null => {
    const location = cellLocation(table, key, row.rowNumber);
    const outcome = parse(row.cells.get(key) ?? null);
    if (!outcome.ok) {
      issues.push(importIssue(outcome.code, location, outcome.params));
      return null;
    }
    if (outcome.value === null && REQUIRED.has(key)) {
      issues.push(importIssue(ImportIssueCode.ValueRequired, location));
    }
    return outcome.value;
  };
  const code = read(C.SapCode, readText);
  const name = read(C.Name, readText);
  const ourPrice = read(C.OurPrice, (cell) => readNumber(cell, PRICE_RULE));
  const regular = read(C.OurRegularPrice, (cell) =>
    readNumber(cell, PRICE_RULE),
  );
  const promoUntil = read(C.OurPromoUntil, readDate);
  const salesVolume = read(C.SalesVolume, (cell) =>
    readNumber(cell, SALES_VOLUME),
  );
  const purchaseIssues = issues.length;
  const purchase = read(C.PurchasePrice, (cell) =>
    readNumber(cell, PURCHASE_PRICE),
  );
  if (
    table.columns.has(C.PurchasePrice) &&
    issues.length === purchaseIssues &&
    (purchase === null || purchase === 0)
  ) {
    issues.push(
      importIssue(
        ImportIssueCode.PurchasePriceMissing,
        cellLocation(table, C.PurchasePrice, row.rowNumber),
      ),
    );
  }
  return {
    rowNumber: row.rowNumber,
    code,
    name,
    our_price: ourPrice,
    our_regular_price: regular,
    our_promo_until: promoUntil,
    sales_volume: salesVolume,
    purchase_price: purchase === 0 ? null : purchase,
    store_prices: [],
    issues,
  };
}
