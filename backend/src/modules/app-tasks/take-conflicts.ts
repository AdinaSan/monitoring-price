import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { DbExecutor } from '../../database/database.types';
import { lockHolderName } from '../locks/lock-holder-name';
import type { LockRow } from '../locks/task-locks.repository';
import { AppTasksRepository } from './app-tasks.repository';
import { TaskTakeRepository } from './task-take.repository';

/**
 * Ошибки 409 при взятии маркета с `details` по контракту `app-collection.md`:
 * StateBusy (кто занял, сколько собрано, когда освободится) и TasksSwitch (мой текущий маркет).
 */
@Injectable()
export class TakeConflicts {
  constructor(
    private readonly repository: TaskTakeRepository,
    private readonly tasks: AppTasksRepository,
  ) {}

  /** 409 `TASK_LOCKED`: `{ locked_by_name, done, total, expires_at }`. */
  async taskLocked(
    executor: DbExecutor,
    lock: LockRow | undefined,
    taskId: string,
  ): Promise<DomainException> {
    const progress = (await this.tasks.progress([taskId], executor)).get(
      taskId,
    );
    const fullName =
      lock === undefined
        ? null
        : await this.repository.fullName(executor, lock.lockedBy);
    return new DomainException(ErrorCode.TASK_LOCKED, {
      locked_by_name: fullName === null ? null : lockHolderName(fullName),
      done: progress?.done ?? 0,
      total: progress?.total ?? 0,
      expires_at: lock?.expiresAt.toISOString() ?? null,
    });
  }

  /** 409 `OPERATOR_HAS_ACTIVE_TASK`: `{ active_task: { id, store_name, done, total } }`. */
  async hasActiveTask(
    executor: DbExecutor,
    activeTaskId: string,
  ): Promise<DomainException> {
    const progress = (await this.tasks.progress([activeTaskId], executor)).get(
      activeTaskId,
    );
    return new DomainException(ErrorCode.OPERATOR_HAS_ACTIVE_TASK, {
      active_task: {
        id: activeTaskId,
        store_name: await this.repository.storeName(executor, activeTaskId),
        done: progress?.done ?? 0,
        total: progress?.total ?? 0,
      },
    });
  }
}
