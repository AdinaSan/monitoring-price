import {
  type ImportKind,
  ImportRowAction,
  ImportStatus,
} from '../../../common/enums';
import {
  ImportIssueCode,
  ImportIssueSeverity,
} from '../issues/import-issue-code.enum';
import { ImportRowFilter, ImportRowStatus } from './import-session.dto';
import { IMPORT_EXAMPLE } from './import.examples';

/** Общие поля примера сессии загрузки. */
export function importSessionExample(
  kind: ImportKind,
  mapped: readonly { key: string; letter: string; header: string }[],
) {
  return {
    id: IMPORT_EXAMPLE.id,
    kind,
    status: ImportStatus.Draft,
    can_apply: false,
    file_name: 'upload.xlsx',
    file_size: 48_213,
    sheet_name: 'Лист1',
    header_row: 1,
    counts: {
      rows_total: 99,
      rows_with_errors: 1,
      rows_with_warnings: 2,
      errors_total: 1,
      warnings_total: 2,
      create: 4,
      update: 7,
      unchanged: 87,
      invalid: 1,
    },
    columns: {
      mapped: [...mapped],
      ignored: [{ letter: 'M', header: 'Конкурента X' }],
      missing: [],
    },
    file_issues: [],
    created_at: IMPORT_EXAMPLE.createdAt,
    expires_at: IMPORT_EXAMPLE.expiresAt,
    applied_at: null,
  };
}

export const SKU_NOT_FOUND_ISSUE_EXAMPLE = {
  severity: ImportIssueSeverity.Error,
  code: ImportIssueCode.SkuNotFound,
  column: 'sap_code',
  header: 'Сап код',
  cell: 'B88',
  params: { code: '101099999-00001' },
};

export function importRowsExample<V>(
  values: V,
  issues: readonly object[] = [SKU_NOT_FOUND_ISSUE_EXAMPLE],
) {
  return {
    filter: ImportRowFilter.Errors,
    items: [
      {
        row_number: 88,
        key: '101099999-00001',
        action: ImportRowAction.Invalid,
        status: ImportRowStatus.Error,
        issues: [...issues],
        values,
      },
    ],
    meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
  };
}
