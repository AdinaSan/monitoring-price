import { parseSalesPeriod } from '../../../common/utils/sales-period';
import type { ImportTable } from '../../imports/columns/import-table';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import type { BasketImportForm } from '../dto/basket-import.dto';
import {
  BASKET_IMPORT_COLUMNS,
  BasketImportColumn as C,
} from './basket-import.columns';
import {
  type BasketImportDetails,
  SalesPeriodSource,
} from './basket-import.kind';

type SalesPeriodDetails = BasketImportDetails['sales_period'];

/**
 * Период объёма продаж (Q-26): из формы; иначе из заголовка колонки объёма — с предупреждением
 * «проверьте, что он актуален»; иначе не указан — предупреждение. Не угадываем.
 */
export function resolveSalesPeriod(
  form: BasketImportForm,
  table: ImportTable<C>,
  validFrom: string,
): { period: SalesPeriodDetails; issues: ImportIssue[] } {
  const column = table.columns.get(C.SalesVolume);
  const header = column?.header ?? null;
  if (
    form.sales_period_from !== undefined &&
    form.sales_period_to !== undefined
  ) {
    return {
      period: {
        from: form.sales_period_from,
        to: form.sales_period_to,
        source: SalesPeriodSource.Form,
        header,
      },
      issues: [],
    };
  }
  const location = {
    column: C.SalesVolume,
    header,
    cell: column === undefined ? null : `${column.letter}${table.headerRow}`,
  };
  const parsed = header === null ? null : parseSalesPeriod(header, validFrom);
  if (parsed === null) {
    return {
      period: { from: null, to: null, source: null, header },
      issues: [importIssue(ImportIssueCode.SalesPeriodMissing, location)],
    };
  }
  return {
    period: { ...parsed, source: SalesPeriodSource.FileHeader, header },
    issues: [
      importIssue(ImportIssueCode.SalesPeriodFromHeader, location, {
        from: parsed.from,
        to: parsed.to,
      }),
    ],
  };
}

/** Необязательные колонки шаблона, которых нет в файле: значения будут пустыми. */
export function missingColumnIssues(table: ImportTable<C>): ImportIssue[] {
  return BASKET_IMPORT_COLUMNS.filter((column) =>
    table.missing.includes(column.key),
  ).map((column) =>
    importIssue(ImportIssueCode.ColumnMissing, {
      column: column.key,
      header: column.header,
    }),
  );
}
