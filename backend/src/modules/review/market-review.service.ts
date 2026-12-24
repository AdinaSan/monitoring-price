import { Injectable } from '@nestjs/common';
import { MarketStatus, RowStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import type { DomainEvent } from '../../common/events/domain-events';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { RegionScope } from '../access/region-scope';
import { taskChanged } from '../app-rows/domain/collection-events';
import { PiService } from '../pi/pi.service';
import {
  approveBlock,
  needsNotMarkedConsent,
  type RowCounts,
  sendBlock,
} from './domain/market-rules';
import { BulkAcceptService } from './bulk-accept.service';
import type { BulkAccept, BulkAcceptResult } from './dto/review-actions.dto';
import { ApproveBlock, SendBlock } from './review.enums';
import {
  type ReviewTask,
  ReviewWritesRepository,
} from './review-writes.repository';
import { type Reviewer, TASK_VERSION_REASON } from './row-review.service';

/**
 * Маркет в проверке (BE-5.05, BE-5.06): «Принять выбранные», передача на утверждение,
 * утверждение по принципу четырёх глаз со снимком PI волны (Q-02, Q-48).
 */
/** 409 `rows_not_marked`, если остались неотмеченные SKU, а офис не подтвердил, что знает об этом. */
function assertNotMarkedConsent(counts: RowCounts, accepted: boolean): void {
  if (needsNotMarkedConsent(counts) && !accepted) {
    throw new DomainException(ErrorCode.CONFLICT, {
      reason: SendBlock.RowsNotMarked,
      not_marked: counts[RowStatus.NotMarked],
    });
  }
}

@Injectable()
export class MarketReviewService {
  constructor(
    private readonly writes: ReviewWritesRepository,
    private readonly bulk: BulkAcceptService,
    private readonly pi: PiService,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  /** «Принять выбранные»: пакетом в одной транзакции (`BulkAcceptService`). */
  acceptBulk(
    request: BulkAccept,
    reviewer: Reviewer,
  ): Promise<BulkAcceptResult> {
    return this.bulk.accept(request, reviewer);
  }

  async sendToApproval(
    taskId: string,
    version: number,
    reviewer: Reviewer,
    acceptNotMarked = false,
  ): Promise<void> {
    const events = await this.writes.transaction(async (tx) => {
      const task = await this.lockTask(tx, taskId, version, reviewer.scope);
      const counts = await this.writes.rowCounts(tx, taskId);
      const block = sendBlock(task, counts);
      if (block !== null) {
        throw new DomainException(ErrorCode.CONFLICT, { reason: block });
      }
      assertNotMarkedConsent(counts, acceptNotMarked);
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
    acceptNotMarked = false,
  ): Promise<void> {
    const { events, waveId } = await this.writes.transaction(async (tx) => {
      const task = await this.lockTask(tx, taskId, version, approver.scope);
      // Суперадмин утверждает собранный маркет без отдельной передачи (Q-62): те же условия,
      // что у передачи — нет доработок и непринятых «Внимание», согласие на неотмеченные SKU.
      const direct =
        approver.fourEyesExempt === true &&
        task.sentToApprovalAt === null &&
        task.status !== MarketStatus.Approved;
      if (direct) {
        const counts = await this.writes.rowCounts(tx, taskId);
        const notReady = sendBlock(task, counts);
        if (notReady !== null) {
          throw new DomainException(ErrorCode.CONFLICT, { reason: notReady });
        }
        assertNotMarkedConsent(counts, acceptNotMarked);
      }
      const block = direct
        ? null
        : approveBlock(
            task,
            approver.actorId,
            await this.writes.reviewers(taskId, tx),
            approver.fourEyesExempt,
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
          ...(direct
            ? { sentToApprovalAt: now, sentToApprovalBy: approver.actorId }
            : {}),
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
    exempt = false,
  ): Promise<ApproveBlock | null> {
    // Проверявших нужно знать только для переданного и не утверждённого маркета, который
    // передавал не этот сотрудник: список «Проверка» не делает запрос на каждый маркет (BE-6.03).
    const needsReviewers =
      !exempt &&
      task.status !== MarketStatus.Approved &&
      task.sentToApprovalAt !== null &&
      task.sentToApprovalBy !== approverId;
    const reviewers = needsReviewers
      ? await this.writes.reviewers(task.id)
      : new Set<string>();
    return approveBlock(task, approverId, reviewers, exempt);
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
