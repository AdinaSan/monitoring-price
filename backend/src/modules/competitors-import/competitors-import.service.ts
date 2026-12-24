import { Injectable } from '@nestjs/common';
import { ImportRowAction, ImportStatus } from '../../common/enums';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { XlsxReader } from '../../common/xlsx/xlsx.ports';
import type { AdminPrincipal } from '../access/admin-principal';
import { cellLocation } from '../imports/columns/import-table';
import {
  ImportRowFilter,
  type ImportSessionQuery,
} from '../imports/dto/import-session.dto';
import { ImportSessionsService } from '../imports/import-sessions.service';
import { hasErrors } from '../imports/import-summary';
import { IMPORT_FIRST_PAGE } from '../imports/imports.constants';
import { importIssue } from '../imports/issues/import-issue';
import { readUploadTable } from '../imports/upload/read-upload-table';
import type { UploadedXlsxFile } from '../imports/upload/uploaded-file';
import { CHAIN_NAME_TAKEN } from '../locations/chains/chains.service';
import { mapUniqueViolation } from '../locations/shared/location-errors';
import { CompetitorsImportApplier } from './competitors-import.applier';
import { COMPETITOR_IMPORT_COLUMNS } from './competitors-import.columns';
import { COMPETITORS_IMPORT_SPEC } from './competitors-import.kind';
import { CompetitorsImportRepository } from './competitors-import.repository';
import { planCompetitorRows, summarizePlan } from './domain/competitor-plan';
import { mapCompetitorRow } from './domain/competitor-row.mapper';
import type { CompetitorImportSession } from './dto/competitors-import.dto';

const FIRST_PAGE: ImportSessionQuery = {
  ...IMPORT_FIRST_PAGE,
  filter: ImportRowFilter.All,
};
/** Название конкурента заняли между проверкой и записью — файл нужно проверить заново. */
const NAME_TAKEN_OUTDATED = {
  ...CHAIN_NAME_TAKEN,
  code: ErrorCode.IMPORT_OUTDATED,
};

/**
 * Загрузка конкурентов и маркетов из xlsx (Q-61): файл → разбор ячеек → сверка со
 * справочниками → сессия с отчётом → применение одной транзакцией, только без ошибок.
 */
@Injectable()
export class CompetitorsImportService {
  constructor(
    private readonly reader: XlsxReader,
    private readonly repository: CompetitorsImportRepository,
    private readonly applier: CompetitorsImportApplier,
    private readonly sessions: ImportSessionsService,
  ) {}

  async upload(
    file: UploadedXlsxFile | undefined,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<CompetitorImportSession> {
    const { upload, table } = await readUploadTable(
      this.reader,
      file,
      COMPETITOR_IMPORT_COLUMNS,
    );
    const mapped = table.rows.map((row) => mapCompetitorRow(row, table));
    const planned = planCompetitorRows(
      mapped,
      await this.repository.directory(admin.regionScope),
    );
    const rows = mapped.map((row, index) => {
      const plan = planned[index];
      const issues = [
        ...row.issues,
        ...(plan?.issues ?? []).map((issue) =>
          importIssue(
            issue.code,
            cellLocation(table, issue.column, row.rowNumber),
            issue.params,
          ),
        ),
      ];
      return {
        rowNumber: row.rowNumber,
        key: row.values.store,
        action: hasErrors(issues)
          ? ImportRowAction.Invalid
          : (plan?.action ?? ImportRowAction.Invalid),
        issues,
        values: row.values,
        store: plan?.store ?? null,
      };
    });
    const id = await this.sessions.create(
      COMPETITORS_IMPORT_SPEC,
      {
        table,
        fileName: upload.originalname,
        fileSize: upload.size,
        fileIssues: [],
        details: summarizePlan(rows),
      },
      rows,
      actor,
    );
    return this.get(id, FIRST_PAGE);
  }

  async get(
    id: string,
    query: ImportSessionQuery,
  ): Promise<CompetitorImportSession> {
    const view = await this.sessions.load(COMPETITORS_IMPORT_SPEC, id);
    const base = await this.sessions.present(
      COMPETITORS_IMPORT_SPEC,
      view,
      query,
    );
    return { ...base, plan: view.details, result: view.result };
  }

  /** Повтор и параллельный запрос возвращают ту же применённую сессию. */
  async apply(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<CompetitorImportSession> {
    const view = await this.sessions.load(COMPETITORS_IMPORT_SPEC, id);
    if (view.status !== ImportStatus.Applied) {
      this.sessions.assertApplicable(view);
      const rows = await this.sessions.rows(COMPETITORS_IMPORT_SPEC, id);
      try {
        await this.repository.transaction(async (tx) => {
          if (await this.sessions.lockForApply(tx, id)) return;
          const result = await this.applier.apply(
            id,
            rows,
            admin.regionScope,
            actor,
            tx,
          );
          await this.sessions.markApplied(
            tx,
            COMPETITORS_IMPORT_SPEC,
            id,
            result,
            actor,
          );
        });
      } catch (error: unknown) {
        throw mapUniqueViolation(error, [NAME_TAKEN_OUTDATED]);
      }
    }
    return this.get(id, FIRST_PAGE);
  }

  discard(id: string, actor: ActorContext): Promise<void> {
    return this.sessions.discard(COMPETITORS_IMPORT_SPEC, id, actor);
  }
}
