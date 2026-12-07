import { z } from 'zod';
import { type PaginationMeta } from '../../common/dto/pagination.dto';
import { ImportStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import {
  ImportIssueSchema,
  type ImportRowFilter,
  StoredImportSummarySchema,
} from './dto/import-session.dto';
import type {
  ImportRowRecord,
  ImportSessionRecord,
} from './import-sessions.repository';
import type { ImportSessionView, ImportSpec } from './import-spec';
import { rowStatusOf } from './import-summary';

export const ImportIssuesSchema = z.array(ImportIssueSchema);

/** Строка отчёта для API. */
export function presentImportRow<V>(
  spec: ImportSpec<V, unknown, unknown>,
  row: ImportRowRecord,
) {
  const issues = ImportIssuesSchema.parse(row.issues);
  return {
    row_number: row.rowNumber,
    key: row.key,
    action: row.action,
    status: rowStatusOf(issues),
    issues,
    values: spec.values.parse(row.values),
  };
}

/** Общие поля сессии загрузки для API; поля вида загрузки добавляет его модуль. */
export function presentImportSession<V, D, R>(
  spec: ImportSpec<V, D, R>,
  view: ImportSessionView<D, R>,
  page: {
    readonly canApply: boolean;
    readonly filter: ImportRowFilter;
    readonly rows: readonly ImportRowRecord[];
    readonly meta: PaginationMeta;
  },
) {
  return {
    id: view.id,
    kind: view.kind,
    status: view.status,
    can_apply: page.canApply,
    file_name: view.fileName,
    file_size: view.fileSize,
    sheet_name: view.sheetName,
    header_row: view.summary.header_row,
    counts: view.summary.counts,
    columns: view.summary.columns,
    file_issues: view.summary.file_issues,
    created_at: view.createdAt.toISOString(),
    expires_at: view.expiresAt.toISOString(),
    applied_at: view.appliedAt?.toISOString() ?? null,
    rows: {
      filter: page.filter,
      items: page.rows.map((row) => presentImportRow(spec, row)),
      meta: page.meta,
    },
  };
}

/** Отменённая → 410 `IMPORT_DISCARDED`, просроченная → 410 `IMPORT_EXPIRED`. */
export function assertSessionOpen(record: ImportSessionRecord): void {
  if (record.status === ImportStatus.Expired) {
    throw new DomainException(ErrorCode.IMPORT_EXPIRED);
  }
  if (record.status === ImportStatus.Discarded) {
    throw new DomainException(ErrorCode.IMPORT_DISCARDED);
  }
}

/** Запись БД → сессия с проверенными схемами jsonb. */
export function toImportSessionView<V, D, R>(
  spec: ImportSpec<V, D, R>,
  record: ImportSessionRecord,
): ImportSessionView<D, R> {
  return {
    ...record,
    summary: StoredImportSummarySchema.parse(record.summary),
    details: spec.details.parse(record.details),
    result: record.result === null ? null : spec.result.parse(record.result),
  };
}
