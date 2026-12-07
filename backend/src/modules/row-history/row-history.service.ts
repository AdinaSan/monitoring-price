import { Injectable } from '@nestjs/common';
import type { ChangeSource, RowEventAction } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { DbExecutor } from '../../database/database.types';
import type { RegionScope } from '../access/region-scope';
import { type RowHistory, RowSnapshotSchema } from './dto/row-history.dto';
import { RowHistoryRepository } from './row-history.repository';
import { diffRowStates, type RowState } from './row-snapshot';

/** Одно изменение строки для истории: состояния до и после — сервис сам оставит только разницу. */
export interface RowChange {
  rowId: string;
  /** null — система. */
  actorId: string | null;
  action: RowEventAction;
  source: ChangeSource;
  before: RowState;
  after: RowState;
  /** Версия строки после изменения. */
  rowVersion: number;
  comment?: string | null;
  /** Причина возврата кодом (`return`). */
  reason?: string | null;
  at: Date;
}

/**
 * История строки (BE-3.08; ТЗ §7, правило 7): кто, когда, что было, что стало.
 * `record` вызывается в транзакции изменения — оператором (S3) и проверкой офиса (S5).
 */
@Injectable()
export class RowHistoryService {
  constructor(private readonly repository: RowHistoryRepository) {}

  async record(tx: DbExecutor, changes: readonly RowChange[]): Promise<void> {
    await this.repository.insert(
      tx,
      changes.map((change) => {
        const diff = diffRowStates(change.before, change.after);
        return {
          rowId: change.rowId,
          actorId: change.actorId,
          action: change.action,
          source: change.source,
          before: diff.before,
          after: diff.after,
          comment: change.comment ?? null,
          reason: change.reason ?? null,
          rowVersion: change.rowVersion,
          at: change.at,
        };
      }),
    );
  }

  /** Причина возврата «На доработке» по строкам (последний комментарий офиса). */
  lastReturnComments(
    rowIds: readonly string[],
    executor?: DbExecutor,
  ): Promise<Map<string, string>> {
    return this.repository.lastReturnComments(rowIds, executor);
  }

  /** История строки для админки: 404 — нет строки, 403 — чужой регион. */
  async list(rowId: string, scope: RegionScope): Promise<RowHistory> {
    const regionId = await this.repository.rowRegion(rowId);
    if (regionId === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    scope.assertRegion(regionId);
    const rows = await this.repository.list(rowId);
    return {
      row_id: rowId,
      items: rows.map(({ event, actorName, actorRole }) => ({
        id: event.id,
        created_at: event.createdAt.toISOString(),
        action: event.action,
        source: event.source,
        actor:
          event.actorId === null || actorName === null || actorRole === null
            ? null
            : { id: event.actorId, full_name: actorName, role: actorRole },
        old_value: RowSnapshotSchema.nullable().parse(event.oldValue),
        new_value: RowSnapshotSchema.nullable().parse(event.newValue),
        comment: event.comment,
        reason: event.reason,
        row_version: event.rowVersion,
      })),
    };
  }
}
