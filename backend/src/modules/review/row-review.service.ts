import { Injectable } from '@nestjs/common';
import { ChangeSource, RowEventAction, RowStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../common/events/domain-events';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import type { RegionScope } from '../access/region-scope';
import { rowChanged, taskChanged } from '../app-rows/domain/collection-events';
import { RowHistoryService } from '../row-history/row-history.service';
import {
  acceptBlock,
  returnBlock,
  statusAfterAccept,
  statusAfterReturn,
} from './domain/market-rules';
import type {
  AcceptRow,
  ReturnRow,
  ReviewRowState,
  ThanksRow,
} from './dto/review-actions.dto';
import { RowReviewBlock } from './review.enums';
import { raise, stateOf } from './review-row-state';
import {
  type ReviewTask,
  ReviewWritesRepository,
} from './review-writes.repository';

/** Кто действует в админке: для истории, аудита и зоны видимости. */
export interface Reviewer {
  actorId: string;
  scope: RegionScope;
  /** Суперадмин: правило четырёх глаз на него не действует. */
  fourEyesExempt?: boolean;
}

type LockedRow = Awaited<
  ReturnType<ReviewWritesRepository['lockRows']>
>[number];

/** Причина 409 `CONFLICT` при гонке за маркет. */
export const TASK_VERSION_REASON = 'task_version';

/**
 * Действия офиса со строкой (BE-5.03, BE-5.04): принять (с правкой цены — видна в истории), вернуть
 * на доработку с причиной, «Спасибо». Версия строки обязательна: устарела — 409 с актуальной строкой.
 */
@Injectable()
export class RowReviewService {
  constructor(
    private readonly writes: ReviewWritesRepository,
    private readonly history: RowHistoryService,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async accept(
    rowId: string,
    request: AcceptRow,
    reviewer: Reviewer,
  ): Promise<ReviewRowState> {
    const { state, events } = await this.writes.transaction((tx) =>
      this.acceptIn(tx, rowId, request, reviewer),
    );
    await this.bus.publish(...events);
    return state;
  }

  /** Принять строку в открытой транзакции (одиночное и «Принять выбранные»). */
  async acceptIn(
    tx: DbExecutor,
    rowId: string,
    request: AcceptRow,
    reviewer: Reviewer,
  ): Promise<{ state: ReviewRowState; events: DomainEvent[] }> {
    const { locked, task } = await this.lock(
      tx,
      rowId,
      request.version,
      reviewer,
    );
    raise(acceptBlock(task, locked.row.status));
    const now = this.clock.now();
    const before = locked.row;
    const shelfPrice = request.shelf_price ?? before.shelfPrice;
    const regularPrice = request.regular_price ?? before.regularPrice;
    const edited =
      shelfPrice !== before.shelfPrice || regularPrice !== before.regularPrice;
    const row = await this.writes.updateRow(
      tx,
      rowId,
      {
        status: RowStatus.OfficeChecked,
        shelfPrice,
        regularPrice,
        reviewed: true,
      },
      { actorId: reviewer.actorId, now },
    );
    const change = {
      rowId,
      actorId: reviewer.actorId,
      source: ChangeSource.Admin,
      rowVersion: row.version,
      at: now,
    };
    const priced = { ...before, shelfPrice, regularPrice };
    await this.history.record(tx, [
      ...(edited
        ? [{ ...change, action: RowEventAction.Edit, before, after: priced }]
        : []),
      {
        ...change,
        action: RowEventAction.Accept,
        before: priced,
        after: row,
        comment: request.comment ?? null,
      },
    ]);
    const events: DomainEvent[] = [rowChanged(task, row, now)];
    const status = statusAfterAccept(
      task.status,
      await this.writes.rowCounts(tx, task.id),
    );
    if (status !== task.status) {
      await this.writes.setTask(tx, task.id, { status }, now);
      events.push(taskChanged(task, status, now));
    }
    return { state: stateOf(row), events };
  }

  async return(
    rowId: string,
    request: ReturnRow,
    reviewer: Reviewer,
  ): Promise<ReviewRowState> {
    const { state, events } = await this.writes.transaction(async (tx) => {
      const { locked, task } = await this.lock(
        tx,
        rowId,
        request.version,
        reviewer,
      );
      raise(returnBlock(task, locked.row.status));
      const now = this.clock.now();
      const row = await this.writes.updateRow(
        tx,
        rowId,
        { status: RowStatus.Rework, reviewed: false },
        { actorId: reviewer.actorId, now },
      );
      await this.history.record(tx, [
        {
          rowId,
          actorId: reviewer.actorId,
          action: RowEventAction.Return,
          source: ChangeSource.Admin,
          before: locked.row,
          after: row,
          comment: request.comment ?? null,
          reason: request.reason,
          rowVersion: row.version,
          at: now,
        },
      ]);
      const status = statusAfterReturn(task.status);
      if (status !== task.status) {
        await this.writes.setTask(tx, task.id, { status }, now);
      }
      const events: DomainEvent[] = [
        rowChanged(task, row, now),
        ...(status === task.status ? [] : [taskChanged(task, status, now)]),
        {
          type: DomainEventType.RowsReturned,
          taskId: task.id,
          operatorId: task.operatorId ?? locked.row.enteredBy,
          storeName: task.storeName,
          rows: [
            {
              rowId,
              skuName: locked.skuName,
              reason: request.reason,
              comment: request.comment ?? null,
            },
          ],
          occurredAt: now.toISOString(),
        },
      ];
      return { state: stateOf(row), events };
    });
    await this.bus.publish(...events);
    return state;
  }

  /** «Спасибо»: строка не меняется, благодарность в истории — в сводку оператору в 19:00. */
  async thanks(
    rowId: string,
    request: ThanksRow,
    reviewer: Reviewer,
  ): Promise<ReviewRowState> {
    return this.writes.transaction(async (tx) => {
      const [locked] = await this.writes.lockRows(tx, [rowId]);
      if (locked === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
      await this.task(tx, locked.row.taskId, reviewer);
      if (locked.row.status === RowStatus.NotMarked) {
        raise(RowReviewBlock.RowNotMarked);
      }
      await this.history.record(tx, [
        {
          rowId,
          actorId: reviewer.actorId,
          action: RowEventAction.Thanks,
          source: ChangeSource.Admin,
          before: locked.row,
          after: locked.row,
          comment: request.comment ?? null,
          rowVersion: locked.row.version,
          at: this.clock.now(),
        },
      ]);
      return stateOf(locked.row);
    });
  }

  async lock(
    tx: DbExecutor,
    rowId: string,
    version: number,
    reviewer: Reviewer,
  ): Promise<{ locked: LockedRow; task: ReviewTask }> {
    const [locked] = await this.writes.lockRows(tx, [rowId]);
    if (locked === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    const task = await this.task(tx, locked.row.taskId, reviewer);
    if (locked.row.version !== version) {
      throw new DomainException(ErrorCode.ROW_VERSION_CONFLICT, {
        row: stateOf(locked.row),
      });
    }
    return { locked, task };
  }

  private async task(
    tx: DbExecutor,
    taskId: string,
    reviewer: Reviewer,
  ): Promise<ReviewTask> {
    const task = await this.writes.lockTask(tx, taskId);
    if (task === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    reviewer.scope.assertRegion(task.regionId);
    return task;
  }
}
