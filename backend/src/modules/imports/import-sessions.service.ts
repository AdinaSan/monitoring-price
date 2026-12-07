import { Injectable } from '@nestjs/common';
import {
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { ImportStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { addMs, Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import type { ImportTable } from './columns/import-table';
import type { ImportSessionQuery } from './dto/import-session.dto';
import {
  assertSessionOpen,
  ImportIssuesSchema,
  presentImportSession,
  toImportSessionView,
} from './import-session.presenter';
import { IMPORT_SESSION_TTL_MS } from './imports.constants';
import type { ImportIssue } from './issues/import-issue';
import { ImportSessionsRepository } from './import-sessions.repository';
import {
  buildSummary,
  hasErrors,
  hasWarnings,
  type PreparedImportRow,
} from './import-summary';
import type { ImportSessionView, ImportSpec } from './import-spec';

export interface NewImport<K extends string, D> {
  readonly table: ImportTable<K>;
  readonly fileName: string;
  readonly fileSize: number;
  readonly fileIssues: readonly ImportIssue[];
  readonly details: D;
  readonly basketId?: string;
  readonly baseVersionId?: string | null;
}

/**
 * Жизненный цикл сессии загрузки xlsx, общий для справочника и корзин: сохранить отчёт,
 * прочитать страницу отчёта, применить (под блокировкой строки сессии), отменить, просрочить.
 * Что именно записывается при применении — решает модуль вида загрузки.
 */
@Injectable()
export class ImportSessionsService {
  constructor(
    private readonly repository: ImportSessionsRepository,
    private readonly clock: Clock,
  ) {}

  async create<K extends string, V, D>(
    spec: ImportSpec<V, D, unknown>,
    input: NewImport<K, D>,
    rows: readonly PreparedImportRow<V>[],
    actor: ActorContext,
  ): Promise<string> {
    const now = this.clock.now();
    await this.repository.purgeOverdue(now);
    return this.repository.insert(
      {
        kind: spec.kind,
        basketId: input.basketId ?? null,
        baseVersionId: input.baseVersionId ?? null,
        fileName: input.fileName,
        fileSize: input.fileSize,
        sheetName: input.table.sheetName,
        summary: buildSummary(input.table, rows, input.fileIssues),
        details: spec.details.parse(input.details),
        createdBy: actor.actorId,
        updatedBy: actor.actorId,
        expiresAt: addMs(now, IMPORT_SESSION_TTL_MS),
      },
      rows.map((row) => ({
        rowNumber: row.rowNumber,
        key: row.key,
        action: row.action,
        hasErrors: hasErrors(row.issues),
        hasWarnings: hasWarnings(row.issues),
        values: spec.values.parse(row.values),
        issues: row.issues,
      })),
    );
  }

  /**
   * Сессия этого вида (и этой корзины). Непримененная просроченная становится `expired` → 410;
   * отменённая → 410 `IMPORT_DISCARDED`; чужая или несуществующая → 404.
   */
  async load<V, D, R>(
    spec: ImportSpec<V, D, R>,
    id: string,
    basketId: string | null = null,
  ): Promise<ImportSessionView<D, R>> {
    const record = await this.repository.find(id);
    if (
      record === undefined ||
      record.kind !== spec.kind ||
      record.basketId !== basketId
    ) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    if (
      record.status === ImportStatus.Draft &&
      record.expiresAt <= this.clock.now()
    ) {
      await this.repository.transaction(async (tx) => {
        await this.repository.update(tx, id, { status: ImportStatus.Expired });
        await this.repository.deleteRows(tx, id);
      });
      throw new DomainException(ErrorCode.IMPORT_EXPIRED);
    }
    assertSessionOpen(record);
    return toImportSessionView(spec, record);
  }

  /** Страница отчёта по строкам и общие поля ответа. */
  async present<V, D, R>(
    spec: ImportSpec<V, D, R>,
    view: ImportSessionView<D, R>,
    query: ImportSessionQuery,
  ) {
    const { rows, total } = await this.repository.pageRows(
      view.id,
      query.filter,
      query.page_size,
      toPaginationOffset(query),
    );
    return presentImportSession(spec, view, {
      canApply: this.canApply(view),
      filter: query.filter,
      rows,
      meta: toPaginationMeta(query, total),
    });
  }

  /** Все строки для применения. */
  async rows<V>(
    spec: ImportSpec<V, unknown, unknown>,
    id: string,
    executor?: DbExecutor,
  ): Promise<PreparedImportRow<V>[]> {
    const rows = await this.repository.allRows(id, executor);
    return rows.map((row) => ({
      rowNumber: row.rowNumber,
      key: row.key,
      action: row.action,
      issues: ImportIssuesSchema.parse(row.issues),
      values: spec.values.parse(row.values),
    }));
  }

  /** Проверка перед применением: черновик без ошибок (иначе 409 `IMPORT_HAS_ERRORS`). */
  assertApplicable(view: ImportSessionView<unknown, unknown>): void {
    if (view.summary.counts.rows_with_errors > 0) {
      throw new DomainException(ErrorCode.IMPORT_HAS_ERRORS, {
        rows_with_errors: view.summary.counts.rows_with_errors,
        errors_total: view.summary.counts.errors_total,
      });
    }
  }

  /**
   * В транзакции применения: блокирует сессию. `true` — её уже применили (параллельный
   * или повторный запрос), писать ничего не нужно.
   */
  async lockForApply(tx: DbExecutor, id: string): Promise<boolean> {
    const record = await this.repository.lock(tx, id);
    if (record === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    assertSessionOpen(record);
    return record.status === ImportStatus.Applied;
  }

  async markApplied<R>(
    tx: DbExecutor,
    spec: ImportSpec<unknown, unknown, R>,
    id: string,
    result: R,
    actor: ActorContext,
    resultVersionId: string | null = null,
  ): Promise<void> {
    await this.repository.update(tx, id, {
      status: ImportStatus.Applied,
      result: spec.result.parse(result),
      resultVersionId,
      appliedAt: this.clock.now(),
      appliedBy: actor.actorId,
      updatedBy: actor.actorId,
    });
  }

  /** Отмена: отчёт удаляется. Повтор безопасен; применённую отменить нельзя (409). */
  async discard(
    spec: ImportSpec<unknown, unknown, unknown>,
    id: string,
    actor: ActorContext,
    basketId: string | null = null,
  ): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const record = await this.repository.lock(tx, id);
      if (
        record === undefined ||
        record.kind !== spec.kind ||
        record.basketId !== basketId
      ) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      if (record.status === ImportStatus.Applied) {
        throw new DomainException(ErrorCode.IMPORT_ALREADY_APPLIED);
      }
      if (record.status === ImportStatus.Draft) {
        await this.repository.update(tx, id, {
          status: ImportStatus.Discarded,
          discardedAt: this.clock.now(),
          updatedBy: actor.actorId,
        });
      }
      await this.repository.deleteRows(tx, id);
    });
  }

  canApply(view: ImportSessionView<unknown, unknown>): boolean {
    return (
      view.status === ImportStatus.Draft &&
      view.summary.counts.rows_with_errors === 0 &&
      view.expiresAt > this.clock.now()
    );
  }
}
