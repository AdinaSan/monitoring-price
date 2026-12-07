import { Injectable } from '@nestjs/common';
import { ChangeSource, RowEventAction, RowStatus } from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { buildErrorBody } from '../../../common/errors/error-body';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { DomainEventBus } from '../../../common/events/domain-event-bus';
import {
  IdempotencyService,
  type IdempotentOutcome,
} from '../../../common/idempotency/idempotency.service';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import { RowHistoryService } from '../../row-history/row-history.service';
import type { RowState } from '../../row-history/row-snapshot';
import { rowChanged } from '../domain/collection-events';
import {
  lateEntryConflict,
  offlineEnteredAt,
  SyncConflictReason,
} from '../domain/offline-conflict';
import { type AppRow, AppRowSchema } from '../dto/app-row.dto';
import {
  type SyncRowItem,
  type SyncRowResult,
  type SyncRowsRequest,
  type SyncRowsResponse,
  SyncItemStatus,
} from '../dto/offline-sync.dto';
import { RowWriteRepository } from '../writes/row-write.repository';
import { TaskLockRepository } from '../writes/task-lock.repository';
import {
  type CollectionSettings,
  CollectionSettingsService,
} from './collection-settings.service';
import { type LockedRow, RowEntryWriter } from './row-entry-writer';
import { rowPatchRequest } from './row-update.service';

/** Конфликты при моей активной блокировке: строку не помечаем, оператор решит сам. */
const LIVE_CONFLICTS: ReadonlyMap<ErrorCode, SyncConflictReason> = new Map([
  [ErrorCode.ROW_LOCKED_BY_OFFICE, SyncConflictReason.OfficeChecked],
  [ErrorCode.ROW_VERSION_CONFLICT, SyncConflictReason.RowChanged],
]);

/** Ввод после истечения блокировки конфликтует с офисом: транзакция откатывается, строка помечается. */
class LateEntryConflict extends Error {
  constructor(
    readonly reason: SyncConflictReason,
    readonly proposed: RowState,
  ) {
    super(`Offline entry conflicts with the office: ${reason}`);
    this.name = LateEntryConflict.name;
  }
}

/**
 * Офлайн-синхронизация строк (BE-4.06; ТЗ §11 «Блокировка истекла без связи»).
 * Каждое изменение — отдельная транзакция с ключом идемпотентности `PATCH /app/rows/{id}`:
 * повтор не создаёт дубль. Блокировка моя — как обычное сохранение. Истекла — ввод применяется,
 * если маркет свободен и строку никто не менял; иначе приоритет у офиса: строка не меняется,
 * помечается `offline_conflict_at`, присланные значения уходят в историю.
 */
@Injectable()
export class OfflineSyncService {
  constructor(
    private readonly writes: RowWriteRepository,
    private readonly locks: TaskLockRepository,
    private readonly writer: RowEntryWriter,
    private readonly history: RowHistoryService,
    private readonly settings: CollectionSettingsService,
    private readonly idempotency: IdempotencyService,
    private readonly events: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async sync(
    operatorId: string,
    body: SyncRowsRequest,
  ): Promise<SyncRowsResponse> {
    const settings = await this.settings.load();
    const results: SyncRowResult[] = [];
    for (const item of body.items) {
      results.push(await this.syncOne(operatorId, item, settings));
    }
    return { results };
  }

  private async syncOne(
    operatorId: string,
    item: SyncRowItem,
    settings: CollectionSettings,
  ): Promise<SyncRowResult> {
    const result = {
      key: item.key,
      row_id: item.row_id,
      conflict_reason: null,
      marked: false,
      row: null,
      error: null,
    };
    try {
      const row = await this.idempotency.execute(
        rowPatchRequest(operatorId, item.row_id, item.change, item.key),
        AppRowSchema,
        (tx) => this.applyItem(tx, operatorId, item, settings),
      );
      return { ...result, status: SyncItemStatus.Applied, row };
    } catch (error: unknown) {
      if (error instanceof LateEntryConflict) {
        const row = await this.markConflict(operatorId, item.row_id, error);
        return {
          ...result,
          status: SyncItemStatus.Conflict,
          conflict_reason: error.reason,
          marked: true,
          row,
        };
      }
      if (!(error instanceof DomainException)) throw error;
      const reason = LIVE_CONFLICTS.get(error.code);
      if (reason === undefined) {
        return {
          ...result,
          status: SyncItemStatus.Rejected,
          error: buildErrorBody(error.code, error.details),
        };
      }
      const row = await this.writes.transaction(async (tx) =>
        this.writer.present(tx, await this.mustLock(tx, item.row_id), true),
      );
      return {
        ...result,
        status: SyncItemStatus.Conflict,
        conflict_reason: reason,
        row,
      };
    }
  }

  private async applyItem(
    tx: DbExecutor,
    operatorId: string,
    item: SyncRowItem,
    settings: CollectionSettings,
  ): Promise<IdempotentOutcome<AppRow>> {
    const now = this.clock.now();
    const locked = await this.mustLock(tx, item.row_id);
    const context = {
      operatorId,
      now,
      settings,
      source: ChangeSource.OfflineSync,
      enteredAt: offlineEnteredAt(new Date(item.saved_at), now),
    };
    const lock = {
      taskId: locked.task.id,
      operatorId,
      now,
      timeoutMs: settings.lockTimeoutMs,
    };
    if (await this.locks.touchIfMine(tx, lock)) {
      if (locked.row.status === RowStatus.OfficeChecked) {
        throw new DomainException(ErrorCode.ROW_LOCKED_BY_OFFICE);
      }
      if (locked.row.version !== item.change.version) {
        throw new DomainException(ErrorCode.ROW_VERSION_CONFLICT);
      }
      return this.writer.apply(tx, locked, item.change, {
        ...context,
        lockIsMine: true,
      });
    }
    if (!(await this.locks.everHeld(tx, locked.task.id, operatorId))) {
      throw new DomainException(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
        task_id: locked.task.id,
      });
    }
    const reason = lateEntryConflict({
      marketStatus: locked.task.status,
      rowStatus: locked.row.status,
      rowVersion: locked.row.version,
      sentVersion: item.change.version,
      holderId: await this.locks.activeHolder(tx, locked.task.id, now),
      operatorId,
    });
    if (reason !== null) {
      const proposed = await this.writer.propose(
        tx,
        locked,
        item.change,
        settings,
      );
      throw new LateEntryConflict(reason, proposed.state);
    }
    return this.writer.apply(tx, locked, item.change, {
      ...context,
      lockIsMine: false,
    });
  }

  /** Пометка конфликта и запись присланных значений в историю (версия строки не меняется). */
  private async markConflict(
    operatorId: string,
    rowId: string,
    conflict: LateEntryConflict,
  ): Promise<AppRow> {
    const now = this.clock.now();
    const { response, task, row } = await this.writes.transaction(
      async (tx) => {
        const locked = await this.mustLock(tx, rowId);
        const marked = await this.writes.markOfflineConflict(tx, rowId, now);
        await this.history.record(tx, [
          {
            rowId,
            actorId: operatorId,
            action: RowEventAction.OfflineConflict,
            source: ChangeSource.OfflineSync,
            before: locked.row,
            after: conflict.proposed,
            rowVersion: locked.row.version,
            at: now,
          },
        ]);
        return {
          response: await this.writer.present(tx, locked, false),
          task: locked.task,
          row: marked,
        };
      },
    );
    await this.events.publish(rowChanged(task, row, now));
    return response;
  }

  private async mustLock(tx: DbExecutor, rowId: string): Promise<LockedRow> {
    const locked = await this.writes.lockRow(tx, rowId);
    if (locked === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    return locked;
  }
}
