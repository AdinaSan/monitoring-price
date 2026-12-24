import type { XlsxCell } from '../../../common/xlsx/xlsx.types';
import type { CellOutcome } from '../../imports/cells/cell-outcome';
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

/** Разбор ячеек одной строки: значение колонки, замечания копятся в `issues`. */
export function rowReader<K extends string>(
  row: DataRow<K>,
  table: ImportTable<K>,
  required: ReadonlySet<K>,
) {
  const issues: ImportIssue[] = [];
  const read = <T>(
    key: K,
    parse: (cell: XlsxCell) => CellOutcome<T | null>,
  ): T | null => {
    const location = cellLocation(table, key, row.rowNumber);
    const outcome = parse(row.cells.get(key) ?? null);
    if (!outcome.ok) {
      issues.push(importIssue(outcome.code, location, outcome.params));
      return null;
    }
    if (outcome.value === null && required.has(key)) {
      issues.push(importIssue(ImportIssueCode.ValueRequired, location));
    }
    return outcome.value;
  };
  return { read, issues };
}

/** Ключи обязательных колонок листа. */
export function requiredKeys<K extends string>(
  columns: readonly { readonly key: K; readonly required: boolean }[],
): ReadonlySet<K> {
  return new Set(
    columns.filter((column) => column.required).map((column) => column.key),
  );
}
