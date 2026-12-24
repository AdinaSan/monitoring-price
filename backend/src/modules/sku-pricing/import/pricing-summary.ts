import {
  countRows,
  describeColumns,
  type PreparedImportRow,
} from '../../imports/import-summary';
import type {
  ImportTable,
  MappedColumn,
} from '../../imports/columns/import-table';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import { UNKNOWN_CODES_LIMIT } from '../sku-pricing.constants';
import {
  PRICE_COLUMNS,
  type PriceColumn,
  type PricingSheet,
  type SalesColumn,
} from './sku-pricing.columns';
import type {
  PricingSheetReport,
  SkuPricingImportValues,
} from './sku-pricing.kind';

type AnyColumn = PriceColumn | SalesColumn;

export type PricingRow = PreparedImportRow<SkuPricingImportValues>;

/** Сводка по листу: счётчики строк и сопоставление колонок. */
export function sheetReport<K extends string>(
  sheet: PricingSheet,
  table: ImportTable<K>,
  rows: readonly PricingRow[],
): PricingSheetReport {
  const counts = countRows(rows, []);
  return {
    sheet,
    sheet_name: table.sheetName,
    header_row: table.headerRow,
    rows_total: counts.rows_total,
    rows_with_errors: counts.rows_with_errors,
    create: counts.create,
    update: counts.update,
    unchanged: counts.unchanged,
    columns: describeColumns(table),
  };
}

/** Коды из строк с этим замечанием: без повторов, до `UNKNOWN_CODES_LIMIT`. */
export function codesWithIssue(
  rows: readonly PricingRow[],
  issueCode: ImportIssueCode,
): string[] {
  const codes = rows.flatMap((row) =>
    row.issues.some((issue) => issue.code === issueCode)
      ? [
          issueCode === ImportIssueCode.OurStoreNotFound
            ? (row.values.store_code ?? '')
            : (row.values.sku_code ?? ''),
        ]
      : [],
  );
  return [...new Set(codes)].sort().slice(0, UNKNOWN_CODES_LIMIT);
}

/** Нет необязательной колонки листа «Цены» — значения запишутся пустыми. */
export function missingPriceColumns(
  table: ImportTable<PriceColumn>,
): ImportIssue[] {
  return PRICE_COLUMNS.filter((column) =>
    table.missing.includes(column.key),
  ).map((column) =>
    importIssue(ImportIssueCode.ColumnMissing, {
      column: column.key,
      header: column.header,
    }),
  );
}

/**
 * Строки обоих листов в одном отчёте. Номер строки в сессии уникален, а на листах номера
 * повторяются, поэтому «Продажи» нумеруются после «Цен»; номер на листе — `values.sheet_row`.
 */
export function mergeRows(
  prices: readonly PricingRow[],
  sales: readonly PricingRow[],
): PricingRow[] {
  const offset = prices.at(-1)?.rowNumber ?? 0;
  return [
    ...prices,
    ...sales.map((row) => ({ ...row, rowNumber: row.rowNumber + offset })),
  ];
}

const SHEETS_SEPARATOR = ', ';

/** Таблица для сводки сессии: имена обоих листов, колонки — первого (по листам — `sheets`). */
export function summaryTable(
  prices: ImportTable<PriceColumn> | null,
  sales: ImportTable<SalesColumn> | null,
): ImportTable<AnyColumn> {
  const primary = prices ?? sales;
  if (primary === null) throw new Error('Pricing file has no sheets');
  return {
    sheetName: [prices?.sheetName, sales?.sheetName]
      .filter((name) => name !== undefined)
      .join(SHEETS_SEPARATOR),
    headerRow: primary.headerRow,
    columns: new Map<AnyColumn, MappedColumn<AnyColumn>>(
      [...primary.columns.values()].map((column) => [column.key, column]),
    ),
    ignored: primary.ignored,
    missing: primary.missing,
    rows: [],
  };
}
