import { ImportRowAction } from '../../common/enums';
import type { ImportTable } from './columns/import-table';
import type {
  ImportColumnsDto,
  ImportCounts,
  StoredImportSummary,
} from './dto/import-session.dto';
import { ImportRowStatus } from './dto/import-session.dto';
import { ImportIssueSeverity } from './issues/import-issue-code.enum';
import type { ImportIssue } from './issues/import-issue';

/** Строка отчёта, готовая к сохранению. */
export interface PreparedImportRow<V> {
  readonly rowNumber: number;
  readonly key: string | null;
  readonly action: ImportRowAction;
  readonly issues: readonly ImportIssue[];
  readonly values: V;
}

const isError = (issue: ImportIssue) =>
  issue.severity === ImportIssueSeverity.Error;
const isWarning = (issue: ImportIssue) =>
  issue.severity === ImportIssueSeverity.Warning;

export function hasErrors(issues: readonly ImportIssue[]): boolean {
  return issues.some(isError);
}

export function hasWarnings(issues: readonly ImportIssue[]): boolean {
  return issues.some(isWarning);
}

export function rowStatusOf(issues: readonly ImportIssue[]): ImportRowStatus {
  if (hasErrors(issues)) {
    return ImportRowStatus.Error;
  }
  return hasWarnings(issues) ? ImportRowStatus.Warning : ImportRowStatus.Ok;
}

export function countRows(
  rows: readonly PreparedImportRow<unknown>[],
  fileIssues: readonly ImportIssue[],
): ImportCounts {
  const issues = rows.flatMap((row) => row.issues);
  const byAction = (action: ImportRowAction) =>
    rows.filter((row) => row.action === action).length;
  return {
    rows_total: rows.length,
    rows_with_errors: rows.filter((row) => hasErrors(row.issues)).length,
    rows_with_warnings: rows.filter((row) => hasWarnings(row.issues)).length,
    errors_total:
      issues.filter(isError).length + fileIssues.filter(isError).length,
    warnings_total:
      issues.filter(isWarning).length + fileIssues.filter(isWarning).length,
    create: byAction(ImportRowAction.Create),
    update: byAction(ImportRowAction.Update),
    unchanged: byAction(ImportRowAction.Unchanged),
    invalid: byAction(ImportRowAction.Invalid),
  };
}

export function describeColumns<K extends string>(
  table: ImportTable<K>,
): ImportColumnsDto {
  return {
    mapped: [...table.columns.values()].map((column) => ({
      key: column.key,
      letter: column.letter,
      header: column.header,
    })),
    ignored: table.ignored.map((column) => ({ ...column })),
    missing: [...table.missing],
  };
}

export function buildSummary<K extends string>(
  table: ImportTable<K>,
  rows: readonly PreparedImportRow<unknown>[],
  fileIssues: readonly ImportIssue[],
): StoredImportSummary {
  return {
    header_row: table.headerRow,
    counts: countRows(rows, fileIssues),
    columns: describeColumns(table),
    file_issues: fileIssues.map((issue) => ({
      ...issue,
      params: { ...issue.params },
    })),
  };
}
