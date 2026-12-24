import type { CatalogSku } from '../../basket-versions/import/basket-row.checks';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
  type IssueLocation,
} from '../../imports/issues/import-issue';

/** Код SAP из файла: нет в справочнике или в архиве — ошибка ячейки. */
export function skuCodeIssues(
  code: string | null,
  sku: CatalogSku | undefined,
  at: IssueLocation,
): ImportIssue[] {
  if (code === null || (sku !== undefined && !sku.archived)) return [];
  return [
    importIssue(
      sku === undefined
        ? ImportIssueCode.SkuNotFound
        : ImportIssueCode.SkuArchived,
      at,
      { code },
    ),
  ];
}
