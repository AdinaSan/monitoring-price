import { Injectable } from '@nestjs/common';
import { LockReleaseReason, MarketStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../common/events/domain-events';
import { Clock, MS_PER_MINUTE } from '../../common/time/clock';
import { TaskLocksRepository } from '../locks/task-locks.repository';
import type { FinishSummary } from './dto/finish-summary.dto';
import {
  type FinishCounts,
  TaskFinishRepository,
} from './task-finish.repository';

function summaryOf(
  taskId: string,
  counts: FinishCounts,
  startedAt: Date | null,
  finishedAt: Date,
): FinishSummary {
  return {
    task_id: taskId,
    status: MarketStatus.Collected,
    total: counts.total,
    marked: counts.marked,
    not_marked: counts.total - counts.marked,
    warnings: counts.warnings,
    photos: counts.photos,
    duration_minutes:
      startedAt === null
        ? null
        : Math.round(
            (finishedAt.getTime() - startedAt.getTime()) / MS_PER_MINUTE,
          ),
  };
}

/**
 * «Завершить сбор» (BE-4.07; ТЗ §7 правило 4 — можно с неотмеченными строками): маркет «Собрано»,
 * блокировка снимается с причиной `finished`, после коммита — события SSE и итог в бот.
 * Повтор тем же оператором после успеха возвращает ту же сводку без новых событий.
 */
@Injectable()
export class TaskFinishService {
  constructor(
    private readonly repository: TaskFinishRepository,
    private readonly locks: TaskLocksRepository,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async finish(taskId: string, operatorId: string): Promise<FinishSummary> {
    const now = this.clock.now();
    const result = await this.repository.transaction(async (tx) => {
      const task = await this.repository.task(tx, taskId);
      if (task === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      const lock = await this.locks.activeForTask(tx, taskId);
      const counts = await this.repository.counts(tx, taskId);
      if (
        lock === undefined &&
        task.status === MarketStatus.Collected &&
        task.collectedBy === operatorId
      ) {
        return {
          summary: summaryOf(
            taskId,
            counts,
            task.startedAt,
            task.collectedAt ?? now,
          ),
          events: [],
        };
      }
      if (lock?.lockedBy !== operatorId || lock.expiresAt <= now) {
        throw new DomainException(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
          task_id: taskId,
        });
      }
      await this.repository.markCollected(tx, taskId, operatorId, now);
      await this.locks.close(tx, lock.id, {
        at: now,
        reason: LockReleaseReason.Finished,
        by: null,
      });
      const occurredAt = now.toISOString();
      const base = {
        taskId,
        waveId: task.waveId,
        regionId: task.regionId,
        occurredAt,
      };
      const events: DomainEvent[] = [
        {
          ...base,
          type: DomainEventType.TaskReleased,
          operatorId,
          reason: LockReleaseReason.Finished,
        },
        {
          ...base,
          type: DomainEventType.TaskChanged,
          status: MarketStatus.Collected,
        },
        {
          type: DomainEventType.CollectionFinished,
          taskId,
          operatorId,
          storeName: task.storeName,
          summary: {
            total: counts.total,
            marked: counts.marked,
            photos: counts.photos,
            warnings: counts.warnings,
          },
          occurredAt,
        },
      ];
      return {
        summary: summaryOf(taskId, counts, task.startedAt, now),
        events,
      };
    });
    await this.bus.publish(...result.events);
    return result.summary;
  }
}
