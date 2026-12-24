import {
  type XlsxFailureParams,
  XlsxFileError,
  XlsxFileFailure,
  type XlsxSheet,
} from '../../../common/xlsx/xlsx.types';
import { isBlankCell } from '../../imports/cells/cell-parsers';
import {
  type ImportColumn,
  normalizeHeader,
} from '../../imports/columns/import-column';
import {
  type ImportTable,
  readImportTable,
} from '../../imports/columns/import-table';
import { TEMPLATE_SHEETS } from '../../imports/template/import-template';
import {
  PRICE_COLUMNS,
  type PriceColumn,
  PRICING_SHEET_NAMES,
  PricingSheet,
  SALES_COLUMNS,
  type SalesColumn,
} from './sku-pricing.columns';

/** Таблицы файла: хотя бы одна есть. */
export interface PricingTables {
  readonly prices: ImportTable<PriceColumn> | null;
  readonly sales: ImportTable<SalesColumn> | null;
}

type SheetResult<K extends string> =
  | { readonly table: ImportTable<K> }
  | { readonly table: null; readonly error: XlsxFileError | null };

const isNamed = (sheet: XlsxSheet, name: string) =>
  normalizeHeader(sheet.name) === normalizeHeader(name);

const isExample = (sheet: XlsxSheet) =>
  normalizeHeader(sheet.name).startsWith(
    normalizeHeader(TEMPLATE_SHEETS.example),
  );

const isEmptySheet = (sheet: XlsxSheet) =>
  sheet.rows.every((row) => row.every(isBlankCell));

/**
 * Один лист: по имени («Цены», «Продажи»), иначе — первый, где есть все обязательные колонки.
 * Лист с нужным именем, но без обязательных колонок — отказ (иначе опечатка в заголовке молча
 * потеряла бы половину файла). Лист только с заголовком — «листа нет».
 */
function readSheet<K extends string>(
  sheets: readonly XlsxSheet[],
  name: string,
  columns: readonly ImportColumn<K>[],
): SheetResult<K> {
  const named = sheets.find((sheet) => isNamed(sheet, name));
  if (named !== undefined && isEmptySheet(named)) {
    return { table: null, error: null };
  }
  const others = sheets.filter(
    (sheet) =>
      !Object.values(PRICING_SHEET_NAMES).some((known) =>
        isNamed(sheet, known),
      ),
  );
  const candidates = named === undefined ? others : [named];
  if (candidates.length === 0) return { table: null, error: null };
  try {
    return { table: readImportTable(candidates, columns) };
  } catch (error: unknown) {
    if (!(error instanceof XlsxFileError)) throw error;
    const absent =
      error.reason === XlsxFileFailure.NoDataRows ||
      (error.reason === XlsxFileFailure.MissingColumns && named === undefined);
    if (absent) return { table: null, error };
    throw error;
  }
}

/** Ни одного листа с данными: «нет строк», если заголовки на месте, иначе — каких колонок не хватает. */
function nothingFound(errors: readonly (XlsxFileError | null)[]) {
  const reason = errors.some(
    (error) => error?.reason === XlsxFileFailure.NoDataRows,
  )
    ? XlsxFileFailure.NoDataRows
    : XlsxFileFailure.MissingColumns;
  const required = [...PRICE_COLUMNS, ...SALES_COLUMNS].filter(
    (column) => column.required,
  );
  const params: XlsxFailureParams =
    reason === XlsxFileFailure.NoDataRows
      ? {}
      : {
          missing: [...new Set(required.map((column) => column.key))],
          expected_headers: [
            ...new Set(required.map((column) => column.header)),
          ],
        };
  return new XlsxFileError(reason, params);
}

/** Листы «Цены» и «Продажи»; в файле может быть только один из них. Примеры шаблона не читаются. */
export function readPricingSheets(sheets: readonly XlsxSheet[]): PricingTables {
  if (sheets.length === 0) {
    throw new XlsxFileError(XlsxFileFailure.FileEmpty);
  }
  const data = sheets.filter((sheet) => !isExample(sheet));
  const prices = readSheet(
    data,
    PRICING_SHEET_NAMES[PricingSheet.Prices],
    PRICE_COLUMNS,
  );
  const sales = readSheet(
    data.filter((sheet) => sheet.name !== prices.table?.sheetName),
    PRICING_SHEET_NAMES[PricingSheet.Sales],
    SALES_COLUMNS,
  );
  if (prices.table === null && sales.table === null) {
    throw nothingFound([prices.error, sales.error]);
  }
  return { prices: prices.table, sales: sales.table };
}
