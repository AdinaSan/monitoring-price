import type { ImportIssueCode } from '../issues/import-issue-code.enum';
import type { ImportIssueParams } from '../issues/import-issue';

/** Результат разбора ячейки: значение или код замечания с параметрами. */
export type CellOutcome<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly code: ImportIssueCode;
      readonly params: ImportIssueParams;
    };

export const cellOk = <T>(value: T): CellOutcome<T> => ({ ok: true, value });

export const cellFail = <T>(
  code: ImportIssueCode,
  params: ImportIssueParams = {},
): CellOutcome<T> => ({ ok: false, code, params });
