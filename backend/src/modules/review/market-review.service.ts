import { Injectable } from '@nestjs/common';
import { MarketStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import type { DomainEvent } from '../../common/events/domain-events';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { FOREIGN_REGION_REASON, RegionScope } from '../access/region-scope';
import { taskChanged } from '../app-rows/domain/collection-events';
import { PiService } from '../pi/pi.service';
import { approveBlock, sendBlock } from './domain/market-rules';
import {
  type BulkAccept,
  type BulkAcceptResult,
  BulkItemOutcome,
} from './dto/review-actions.dto';
import { ApproveBlock } from './review.enums';
import {
  type ReviewTask,
  ReviewWritesRepository,
} from './review-writes.repository';
import { stateOf } from './review-row-state';
import {
  type Reviewer,
  RowReviewService,
  TASK_VERSION_REASON,
} from './row-review.service';

/** Не найдено при «Принять выбранные». */
const NOT_FOUND_REASON = 'not_found';

/**
 * Маркет в проверке (BE-5.05, BE-5.06): «Принять выбранные», передача на утверждение,
 * утверждение по принципу четырёх глаз со снимком PI волны (Q-02, Q-48).
 */
@Injectable()
export class MarketReviewService {
  constructor(
    private readonly writes: ReviewWritesRepository,
    private readonly rows: RowReviewService,
    private readonly pi: PiService,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  /** Каждая строка — своя транзакция: конфликт одной не отменяет остальные. */
  async acceptBulk(
    request: BulkAccept,
    reviewer: Reviewer,
  ): Promise<BulkAcceptResult> {
    const results: BulkAcceptResult['results'] = [];
    for (const item of request.items) {
      results.push(await this.acceptOne(item, reviewer));
    }
    return { results };
  }

  async sendToApproval(
    taskId: string,
    version: number,
    reviewer: Reviewer,
  ): Promise<void> {
    const events = await this.writes.transaction(async (tx) => {
      const task = await this.lockTask(tx, taskId, version, reviewer.scope);
      const block = sendBlock(task, await this.writes.rowCounts(tx, taskId));
      if (block !== null) {
        throw new DomainException(ErrorCode.CONFLICT, { reason: block });
      }
      const now = this.clock.now();
      await this.writes.setTask(
        tx,
        taskId,
        { sentToApprovalAt: now, sentToApprovalBy: reviewer.actorId },
        now,
      );
      return [taskChanged(task, task.status, now)];
    });
    await this.bus.publish(...events);
  }

  /** Утвердить: статус «Утверждено», данные идут в экспорт и PI; снимок PI волны пересчитывается. */
  async approve(
    taskId: string,
    version: number,
    approver: Reviewer,
  ): Promise<void> {
    const { events, waveId } = await this.writes.transaction(async (tx) => {
      const task = await this.lockTask(tx, taskId, version, approver.scope);
      const block = approveBlock(
        task,
        approver.actorId,
        await this.writes.reviewers(taskId, tx),
      );
      if (block === ApproveBlock.FourEyes) {
        throw new DomainException(ErrorCode.FORBIDDEN, { reason: block });
      }
      if (block !== null) {
        throw new DomainException(ErrorCode.CONFLICT, { reason: block });
      }
      const now = this.clock.now();
      await this.writes.setTask(
        tx,
        taskId,
        {
          status: MarketStatus.Approved,
          approvedAt: now,
          approvedBy: approver.actorId,
        },
        now,
      );
      const changed: DomainEvent[] = [
        taskChanged(task, MarketStatus.Approved, now),
      ];
      return { events: changed, waveId: task.waveId };
    });
    await this.bus.publish(...events);
    // Снимок по всей волне: он заменяется целиком, поэтому считается по всем регионам.
    await this.pi.recalculate(waveId, RegionScope.all());
  }

  /** Может ли этот сотрудник утвердить маркет (подсказка о четырёх глазах на экране). */
  async approvalBlock(
    task: Pick<
      ReviewTask,
      'id' | 'status' | 'sentToApprovalAt' | 'sentToApprovalBy'
    >,
    approverId: string,
  ): Promise<ApproveBlock | null> {
    // Проверявших нужно знать только для переданного и не утверждённого маркета, который
    // передавал не этот сотрудник: список «Проверка» не делает запрос на каждый маркет (BE-6.03).
    const needsReviewers =
      task.status !== MarketStatus.Approved &&
      task.sentToApprovalAt !== null &&
      task.sentToApprovalBy !== approverId;
    const reviewers = needsReviewers
      ? await this.writes.reviewers(task.id)
      : new Set<string>();
    return approveBlock(task, approverId, reviewers);
  }

  private async acceptOne(
    item: BulkAccept['items'][number],
    reviewer: Reviewer,
  ): Promise<BulkAcceptResult['results'][number]> {
    const skipped = (reason: string) => ({
      row_id: item.row_id,
      outcome: BulkItemOutcome.Skipped,
      reason,
      row: null,
    });
    try {
      const { state, events } = await this.writes.transaction((tx) =>
        this.rows.acceptIn(
          tx,
          item.row_id,
          { version: item.version },
          reviewer,
        ),
      );
      await this.bus.publish(...events);
      return {
        row_id: item.row_id,
        outcome: BulkItemOutcome.Accepted,
        reason: null,
        row: state,
      };
    } catch (error) {
      if (!(error instanceof DomainException)) throw error;
      if (error.code === ErrorCode.ROW_VERSION_CONFLICT) {
        const [current] = await this.writes.transaction((tx) =>
          this.writes.lockRows(tx, [item.row_id]),
        );
        return {
          row_id: item.row_id,
          outcome: BulkItemOutcome.Conflict,
          reason: null,
          row: current === undefined ? null : stateOf(current.row),
        };
      }
      if (error.code === ErrorCode.NOT_FOUND) return skipped(NOT_FOUND_REASON);
      if (error.code === ErrorCode.FORBIDDEN)
        return skipped(FOREIGN_REGION_REASON);
      const reason =
        error.details !== null && 'reason' in error.details
          ? error.details.reason
          : undefined;
      if (error.code === ErrorCode.CONFLICT && typeof reason === 'string') {
        return skipped(reason);
      }
      throw error;
    }
  }

  private async lockTask(
    tx: DbExecutor,
    taskId: string,
    version: number,
    scope: RegionScope,
  ): Promise<ReviewTask> {
    const task = await this.writes.lockTask(tx, taskId);
    if (task === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    scope.assertRegion(task.regionId);
    if (task.version !== version) {
      throw new DomainException(ErrorCode.CONFLICT, {
        reason: TASK_VERSION_REASON,
        version: task.version,
      });
    }
    return task;
  }
}
