import { Injectable } from '@nestjs/common';
import { LockReleaseReason } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import { Clock } from '../../common/time/clock';
import { LockReleaser, releaseEvents } from '../locks/lock-releaser.service';
import { TaskLocksRepository } from '../locks/task-locks.repository';

/**
 * Освободить свой маркет (BE-3.02, макет ReleaseSheet). Данные сохраняются; статус —
 * `in_progress`, если что-то внесено, иначе `not_started`. Повтор после успешного
 * освобождения — без изменений (последняя блокировка маркета была моей). Чужая блокировка
 * или маркет, который я не брал, — 409 `TASK_NOT_LOCKED_BY_YOU`.
 */
@Injectable()
export class TaskReleaseService {
  constructor(
    private readonly locks: TaskLocksRepository,
    private readonly releaser: LockReleaser,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async release(taskId: string, operatorId: string): Promise<void> {
    const now = this.clock.now();
    const released = await this.locks.transaction(async (tx) => {
      const task = await this.locks.taskForRelease(tx, taskId);
      if (task === undefined) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      const lock = await this.locks.activeForTask(tx, taskId);
      if (lock?.lockedBy === operatorId) {
        return this.releaser.release(tx, lock, {
          at: now,
          reason: LockReleaseReason.Released,
          by: null,
        });
      }
      const latest = lock ?? (await this.locks.latestForTask(tx, taskId));
      if (lock !== undefined || latest?.lockedBy !== operatorId) {
        throw new DomainException(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
          task_id: taskId,
        });
      }
      return null;
    });
    if (released !== null) {
      await this.bus.publish(...releaseEvents(released, now.toISOString()));
    }
  }
}
