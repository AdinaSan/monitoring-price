import { Injectable } from '@nestjs/common';
import {
  ChangeSource,
  MarketStatus,
  RowEventAction,
  RowStatus,
} from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { DomainEventBus } from '../../../common/events/domain-event-bus';
import type { DomainEvent } from '../../../common/events/domain-events';
import { IdempotencyService } from '../../../common/idempotency/idempotency.service';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import type { RowChange } from '../../row-history/row-history.service';
import { RowHistoryService } from '../../row-history/row-history.service';
import {
  type EventTask,
  rowChanged,
  taskChanged,
} from '../domain/collection-events';
import { actualRowState } from '../domain/row-entry';
import {
  ActualSkipReason,
  type MarkActualRequest,
  type MarkActualResult,
  MarkActualResultSchema,
} from '../dto/mark-actual.dto';
import { PreviousPricesRepository } from '../queries/previous-prices.repository';
import {
  type ActualTarget,
  RowWriteRepository,
} from '../writes/row-write.repository';
import { TaskLockRepository } from '../writes/task-lock.repository';
import { CollectionSettingsService } from './collection-settings.service';

const ACTUAL_PATH = '/app/rows/actual';

function targetOf(body: MarkActualRequest): ActualTarget {
  return 'row_ids' in body
    ? { rowIds: [...new Set(body.row_ids)] }
    : { categoryId: body.category_id, onlyNotMarked: body.only_not_marked };
}

/**
 * «✓ Актуально» и «Остальные N в категории — актуальны» (`POST /app/rows/actual`; BE-3.07).
 * Одна транзакция: блокировка маркета моя (продлевается) → строки под `FOR UPDATE` →
 * у каждой: «Проверено офисом» — пропуск, нет прошлой цены — пропуск, иначе `actual`,
 * наличие «Есть», цены = прошлым, без предупреждений, история `actual`.
 */
@Injectable()
export class RowsActualService {
  constructor(
    private readonly writes: RowWriteRepository,
    private readonly locks: TaskLockRepository,
    private readonly previous: PreviousPricesRepository,
    private readonly history: RowHistoryService,
    private readonly settings: CollectionSettingsService,
    private readonly idempotency: IdempotencyService,
    private readonly events: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async markActual(
    operatorId: string,
    body: MarkActualRequest,
    key: string,
  ): Promise<MarkActualResult> {
    const { lockTimeoutMs } = await this.settings.load();
    return this.idempotency.execute(
      { userId: operatorId, key, method: 'POST', path: ACTUAL_PATH, body },
      MarkActualResultSchema,
      async (tx) => {
        const now = this.clock.now();
        const task = await this.writes.findTask(tx, body.task_id);
        if (task === undefined) {
          throw new DomainException(ErrorCode.NOT_FOUND);
        }
        await this.locks.assertAndTouch(tx, {
          taskId: task.id,
          operatorId,
          now,
          timeoutMs: lockTimeoutMs,
        });
        return this.apply(tx, task, targetOf(body), { operatorId, now });
      },
    );
  }

  private async apply(
    tx: DbExecutor,
    task: EventTask & { status: MarketStatus },
    target: ActualTarget,
    context: { operatorId: string; now: Date },
  ) {
    const { operatorId, now } = context;
    const rows = (await this.writes.lockTargetRows(tx, task.id, target)).map(
      ({ row }) => row,
    );
    const previous = await this.previous.forRows(
      rows.map((row) => row.id),
      tx,
    );
    const result: MarkActualResult = { updated: [], skipped: [] };
    const changes: RowChange[] = [];
    const events: DomainEvent[] = [];
    for (const row of rows) {
      const price = previous.get(row.id);
      if (row.status === RowStatus.OfficeChecked) {
        result.skipped.push({
          id: row.id,
          reason: ActualSkipReason.OfficeChecked,
        });
        continue;
      }
      if (price === undefined) {
        result.skipped.push({
          id: row.id,
          reason: ActualSkipReason.NoPreviousPrice,
        });
        continue;
      }
      const state = actualRowState(row, price);
      const updated = await this.writes.update(tx, row.id, {
        state,
        operatorId,
        now,
      });
      result.updated.push({
        id: updated.id,
        status: RowStatus.Actual,
        version: updated.version,
      });
      changes.push({
        rowId: row.id,
        actorId: operatorId,
        action: RowEventAction.Actual,
        source: ChangeSource.MiniApp,
        before: row,
        after: updated,
        rowVersion: updated.version,
        at: now,
      });
      events.push(rowChanged(task, updated, now));
    }
    if ('rowIds' in target) {
      const found = new Set(rows.map((row) => row.id));
      for (const id of target.rowIds.filter((rowId) => !found.has(rowId))) {
        result.skipped.push({ id, reason: ActualSkipReason.NotFound });
      }
    }
    await this.history.record(tx, changes);
    if (
      changes.length > 0 &&
      (await this.writes.markInProgress(tx, task.id, now))
    ) {
      events.push(taskChanged(task, MarketStatus.InProgress, now));
    }
    return {
      response: result,
      afterCommit: () => this.events.publish(...events),
    };
  }
}
