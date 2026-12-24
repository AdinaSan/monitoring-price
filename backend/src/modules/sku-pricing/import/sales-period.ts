import { parseSalesPeriod } from '../../../common/utils/sales-period';
import { SalesPeriodSource } from '../../basket-versions/import/basket-import.kind';
import type { ImportTable } from '../../imports/columns/import-table';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import type { SkuPricingImportForm } from '../dto/sku-pricing-import.dto';
import { SalesColumn as C } from './sku-pricing.columns';
import type { SkuPricingImportDetails } from './sku-pricing.kind';

type Period = NonNullable<SkuPricingImportDetails['sales_period']>;

/**
 * Период продаж — как в файле корзины (Q-26): из формы; иначе из заголовка колонки
 * («Объём продаж 12.09 - 22.09») с предупреждением; иначе не указан — предупреждение.
 */
export function resolvePricingPeriod(
  form: SkuPricingImportForm,
  table: ImportTable<C>,
  today: string,
): { period: Period; issues: ImportIssue[] } {
  const column = table.columns.get(C.SalesVolume);
  const header = column?.header ?? null;
  const { sales_period_from: from, sales_period_to: to } = form;
  if (from !== undefined && to !== undefined) {
    return {
      period: { from, to, source: SalesPeriodSource.Form, header },
      issues: [],
    };
  }
  const location = {
    column: C.SalesVolume,
    header,
    cell: column === undefined ? null : `${column.letter}${table.headerRow}`,
  };
  const parsed = header === null ? null : parseSalesPeriod(header, today);
  return parsed === null
    ? {
        period: { from: null, to: null, source: null, header },
        issues: [importIssue(ImportIssueCode.SalesPeriodMissing, location)],
      }
    : {
        period: { ...parsed, source: SalesPeriodSource.FileHeader, header },
        issues: [
          importIssue(ImportIssueCode.SalesPeriodFromHeader, location, {
            from: parsed.from,
            to: parsed.to,
          }),
        ],
      };
}
