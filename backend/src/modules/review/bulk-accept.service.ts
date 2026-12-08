import { Injectable } from '@nestjs/common';
import { ChangeSource, RowEventAction } from '../../common/enums';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import type { DomainEvent } from '../../common/events/domain-events';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { FOREIGN_REGION_REASON } from '../access/region-scope';
import { rowChanged, taskChanged } from '../app-rows/domain/collection-events';
import { RowHistoryService } from '../row-history/row-history.service';
import { acceptBlock, statusAfterAccept } from './domain/market-rules';
import {
  type BulkAccept,
  type BulkAcceptResult,
  BulkItemOutcome,
} from './dto/review-actions.dto';
import {
  type ReviewTask,
  ReviewWritesRepository,
} from './review-writes.repository';
import { stateOf } from './review-row-state';
import type { Reviewer } from './row-review.service';

/** Не найдено при «Принять выбранные». */
const NOT_FOUND_REASON = 'not_found';

type Result = BulkAcceptResult['results'][number];
type LockedRow = Awaited<
  ReturnType<ReviewWritesRepository['lockRows']>
>[number];

const skipped = (rowId: string, reason: string): Result => ({
  row_id: rowId,
  outcome: BulkItemOutcome.Skipped,
  reason,
  row: null,
});

/**
 * «Принять выбранные» (BE-5.05) пакетом (BE-6.03, CMN-6.05): одна транзакция и несколько
 * запросов на весь маркет вместо отдельной транзакции на строку (300 строк — ~2,8 с на
 * PostgreSQL). Правила те же, что у одиночного «Принять»: нет строки или чужой регион —
 * `skipped`, устаревшая версия — `conflict` с актуальной строкой, запрет по статусу —
 * `skipped` с причиной; остальные строки принимаются вместе.
 */
@Injectable()
export class BulkAcceptService {
  constructor(
    private readonly writes: ReviewWritesRepository,
    private readonly history: RowHistoryService,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async accept(
    request: BulkAccept,
    reviewer: Reviewer,
  ): Promise<BulkAcceptResult> {
    const { results, events } = await this.writes.transaction((tx) =>
      this.acceptIn(tx, request, reviewer),
    );
    await this.bus.publish(...events);
    return { results };
  }

  private async acceptIn(
    tx: DbExecutor,
    request: BulkAccept,
    reviewer: Reviewer,
  ): Promise<{ results: Result[]; events: DomainEvent[] }> {
    const ids = [...new Set(request.items.map((item) => item.row_id))];
    const locked = new Map(
      (await this.writes.lockRows(tx, ids)).map((item) => [item.row.id, item]),
    );
    const tasks = await this.lockTasks(tx, [...locked.values()], reviewer);
    const now = this.clock.now();
    const seen = new Set<string>();
    const accepted: LockedRow[] = [];
    // Итог строки: готовый ответ (пропуск, конфликт) или «принять» — ответ после записи.
    const decisions = request.items.map((item): Result | string => {
      const current = locked.get(item.row_id);
      const task =
        current === undefined ? undefined : tasks.get(current.row.taskId);
      if (current === undefined || task === undefined) {
        return skipped(item.row_id, NOT_FOUND_REASON);
      }
      if (task === null) return skipped(item.row_id, FOREIGN_REGION_REASON);
      if (current.row.version !== item.version || seen.has(item.row_id)) {
        return {
          row_id: item.row_id,
          outcome: BulkItemOutcome.Conflict,
          reason: null,
          row: stateOf(current.row),
        };
      }
      const block = acceptBlock(task, current.row.status);
      if (block !== null) return skipped(item.row_id, block);
      seen.add(item.row_id);
      accepted.push(current);
      return item.row_id;
    });
    const updated = new Map(
      (
        await this.writes.acceptRows(
          tx,
          accepted.map((item) => item.row.id),
          { actorId: reviewer.actorId, now },
        )
      ).map((row) => [row.id, row]),
    );
    await this.history.record(
      tx,
      accepted.flatMap((before) => {
        const after = updated.get(before.row.id);
        return after === undefined
          ? []
          : [
              {
                rowId: after.id,
                actorId: reviewer.actorId,
                action: RowEventAction.Accept,
                source: ChangeSource.Admin,
                before: before.row,
                after,
                comment: null,
                rowVersion: after.version,
                at: now,
              },
            ];
      }),
    );
    const events = await this.taskEvents(tx, tasks, [...updated.values()], now);
    return {
      results: decisions.map((decision): Result => {
        if (typeof decision !== 'string') return decision;
        const row = updated.get(decision);
        return row === undefined
          ? skipped(decision, NOT_FOUND_REASON)
          : {
              row_id: decision,
              outcome: BulkItemOutcome.Accepted,
              reason: null,
              row: stateOf(row),
            };
      }),
      events,
    };
  }

  /** Задания строк под блокировкой; `null` — чужой регион (строки не трогаем). */
  private async lockTasks(
    tx: DbExecutor,
    rows: readonly LockedRow[],
    reviewer: Reviewer,
  ): Promise<Map<string, ReviewTask | null>> {
    const tasks = new Map<string, ReviewTask | null>();
    for (const taskId of new Set(rows.map((item) => item.row.taskId))) {
      const task = await this.writes.lockTask(tx, taskId);
      if (task !== undefined) {
        tasks.set(taskId, reviewer.scope.includes(task.regionId) ? task : null);
      }
    }
    return tasks;
  }

  /** Событие каждой принятой строки и смена статуса маркета, если она случилась. */
  private async taskEvents(
    tx: DbExecutor,
    tasks: ReadonlyMap<string, ReviewTask | null>,
    rows: Awaited<ReturnType<ReviewWritesRepository['acceptRows']>>,
    now: Date,
  ): Promise<DomainEvent[]> {
    const events: DomainEvent[] = [];
    for (const task of tasks.values()) {
      if (task === null) continue;
      const own = rows.filter((row) => row.taskId === task.id);
      if (own.length === 0) continue;
      events.push(...own.map((row) => rowChanged(task, row, now)));
      const status = statusAfterAccept(
        task.status,
        await this.writes.rowCounts(tx, task.id),
      );
      if (status !== task.status) {
        await this.writes.setTask(tx, task.id, { status }, now);
        events.push(taskChanged(task, status, now));
      }
    }
    return events;
  }
}
