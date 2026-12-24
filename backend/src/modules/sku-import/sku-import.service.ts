import { Injectable } from '@nestjs/common';
import { ImportRowAction, ImportStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { XlsxReader } from '../../common/xlsx/xlsx.ports';
import { SkuBulkService } from '../skus/sku-bulk.service';
import { type SkuRowReport, SkuRowAction } from '../skus/sku-bulk.types';
import { countSetChanges } from '../skus/sku-sets';
import {
  type ImportSessionQuery,
  ImportRowFilter,
} from '../imports/dto/import-session.dto';
import { ImportSessionsService } from '../imports/import-sessions.service';
import type { PreparedImportRow } from '../imports/import-summary';
import { hasErrors } from '../imports/import-summary';
import { IMPORT_FIRST_PAGE } from '../imports/imports.constants';
import { readUploadTable } from '../imports/upload/read-upload-table';
import type { UploadedXlsxFile } from '../imports/upload/uploaded-file';
import type { SkuImportSession } from './dto/sku-import.dto';
import { bulkIssues, newCategoryIssues, packIssues } from './sku-bulk-issues';
import { SKU_IMPORT_COLUMNS, SkuImportColumn } from './sku-import.columns';
import { SKU_IMPORT_SPEC, type SkuImportValues } from './sku-import.kind';
import { mapSkuRow, toSkuRowInput } from './sku-row.mapper';

const ACTION_BY_BULK: Readonly<Record<SkuRowAction, ImportRowAction>> = {
  [SkuRowAction.Create]: ImportRowAction.Create,
  [SkuRowAction.Update]: ImportRowAction.Update,
  [SkuRowAction.Unchanged]: ImportRowAction.Unchanged,
  [SkuRowAction.Invalid]: ImportRowAction.Invalid,
};

const FIRST_PAGE: ImportSessionQuery = {
  ...IMPORT_FIRST_PAGE,
  filter: ImportRowFilter.All,
};

/**
 * Загрузка справочника SKU из xlsx (BE-2.04): файл → разбор ячеек → проверка
 * `SkuBulkService.validateRows` → сессия с отчётом по строкам → применение `upsertMany`
 * одной транзакцией, только если ошибок нет («файл с ошибками не применяется»).
 */
@Injectable()
export class SkuImportService {
  constructor(
    private readonly reader: XlsxReader,
    private readonly bulk: SkuBulkService,
    private readonly sessions: ImportSessionsService,
  ) {}

  async upload(
    file: UploadedXlsxFile | undefined,
    actor: ActorContext,
  ): Promise<SkuImportSession> {
    const { upload, table } = await readUploadTable(
      this.reader,
      file,
      SKU_IMPORT_COLUMNS,
    );
    const mapped = table.rows.map((row) => mapSkuRow(row, table));
    const reports = await this.bulk.validateRows(
      mapped.map((row) => toSkuRowInput(row.values)),
    );
    const firstRowByCode = new Map<string, number>();
    for (const row of mapped) {
      if (row.values.code !== null && !firstRowByCode.has(row.values.code)) {
        firstRowByCode.set(row.values.code, row.rowNumber);
      }
    }
    const rows = mapped.map(
      (row, index): PreparedImportRow<SkuImportValues> => {
        const report: SkuRowReport | undefined = reports[index];
        const issues = [
          ...row.issues,
          ...bulkIssues(report?.errors ?? [], row, table, firstRowByCode),
          ...newCategoryIssues(report?.newCategory ?? null, row, table),
          ...packIssues(report?.packMissing ?? false, row, table),
        ];
        return {
          rowNumber: row.rowNumber,
          key: row.values.code,
          action: hasErrors(issues)
            ? ImportRowAction.Invalid
            : ACTION_BY_BULK[report?.action ?? SkuRowAction.Invalid],
          issues,
          values: row.values,
        };
      },
    );
    const id = await this.sessions.create(
      SKU_IMPORT_SPEC,
      {
        table,
        fileName: upload.originalname,
        fileSize: upload.size,
        fileIssues: [],
        details: {
          set_changes: table.columns.has(SkuImportColumn.Sets)
            ? countSetChanges(
                rows.flatMap((row, index) =>
                  row.action === ImportRowAction.Invalid
                    ? []
                    : (reports[index]?.sets ?? []),
                ),
              )
            : null,
        },
      },
      rows,
      actor,
    );
    return this.get(id, FIRST_PAGE);
  }

  async get(id: string, query: ImportSessionQuery): Promise<SkuImportSession> {
    const view = await this.sessions.load(SKU_IMPORT_SPEC, id);
    const base = await this.sessions.present(SKU_IMPORT_SPEC, view, query);
    return {
      ...base,
      set_changes: view.details?.set_changes ?? null,
      result: view.result,
    };
  }

  /**
   * Применение: только без ошибок (409 `IMPORT_HAS_ERRORS`). Справочник проверяется заново
   * в момент записи; если с проверки что-то изменилось и появились ошибки — 409 `IMPORT_OUTDATED`.
   * Повтор после успеха возвращает ту же сессию со статусом `applied`.
   */
  async apply(id: string, actor: ActorContext): Promise<SkuImportSession> {
    const view = await this.sessions.load(SKU_IMPORT_SPEC, id);
    if (view.status === ImportStatus.Applied) {
      return this.get(id, FIRST_PAGE);
    }
    this.sessions.assertApplicable(view);
    const rows = await this.sessions.rows(SKU_IMPORT_SPEC, id);
    try {
      const outcome = await this.bulk.upsertMany(
        rows.map((row) => toSkuRowInput(row.values)),
        actor,
        {
          transaction: {
            before: async (tx) => {
              if (await this.sessions.lockForApply(tx, id)) {
                throw new DomainException(ErrorCode.IMPORT_ALREADY_APPLIED);
              }
            },
            after: (tx, counts) =>
              this.sessions.markApplied(tx, SKU_IMPORT_SPEC, id, counts, actor),
          },
        },
      );
      if (!outcome.applied) {
        throw new DomainException(ErrorCode.IMPORT_OUTDATED, {
          rows_with_errors: outcome.invalid,
        });
      }
    } catch (error: unknown) {
      if (
        !(error instanceof DomainException) ||
        error.code !== ErrorCode.IMPORT_ALREADY_APPLIED
      ) {
        throw error;
      }
    }
    return this.get(id, FIRST_PAGE);
  }

  discard(id: string, actor: ActorContext): Promise<void> {
    return this.sessions.discard(SKU_IMPORT_SPEC, id, actor);
  }
}
