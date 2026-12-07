import { Injectable } from '@nestjs/common';
import {
  LockReleaseReason,
  MarketStatus,
  SystemParameterKey,
  WaveStatus,
} from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../common/events/domain-events';
import { addMs, Clock, MS_PER_MINUTE } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import { TAKEABLE_STATUSES } from '../locks/locks.constants';
import { isFreeForTake } from './take-rules';
import { LockReleaser, releaseEvents } from '../locks/lock-releaser.service';
import {
  type LockRow,
  TaskLocksRepository,
} from '../locks/task-locks.repository';
import { ParametersService } from '../parameters/parameters.service';
import { AppTasksService } from './app-tasks.service';
import type { AppTask } from './dto/app-task.dto';
import { TakeConflicts } from './take-conflicts';
import { type TaskForTake, TaskTakeRepository } from './task-take.repository';

const TASK_LOCK_INDEX = 'task_locks_task_active_uq';
const OPERATOR_LOCK_INDEX = 'task_locks_operator_active_uq';

interface TakeContext {
  tx: DbExecutor;
  operatorId: string;
  now: Date;
  events: DomainEvent[];
}

/**
 * Взять маркет (BE-3.02; ТЗ §7 правила 1–2, §11 «Маркет занят», «Второй маркет»).
 * Одна транзакция: строка оператора и строка задания под блокировкой (взятия одного
 * оператора и одного маркета идут по очереди), истёкшие блокировки снимаются сразу
 * (`expired`), частичные уникальные индексы `task_locks` — последняя страховка от гонки:
 * проигравший получает 409 с данными победителя. События — после коммита.
 */
@Injectable()
export class TaskTakeService {
  constructor(
    private readonly repository: TaskTakeRepository,
    private readonly locks: TaskLocksRepository,
    private readonly releaser: LockReleaser,
    private readonly conflicts: TakeConflicts,
    private readonly tasks: AppTasksService,
    private readonly parameters: ParametersService,
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async take(
    taskId: string,
    operatorId: string,
    releaseCurrent: boolean,
  ): Promise<AppTask> {
    const now = this.clock.now();
    const [freeChoice, lockMinutes] = await Promise.all([
      this.parameters.getBoolean(SystemParameterKey.FreeStoreChoiceEnabled),
      this.parameters.getInteger(SystemParameterKey.LockTimeoutMinutes),
    ]);
    const expiresAt = addMs(now, lockMinutes * MS_PER_MINUTE);
    let events: DomainEvent[];
    try {
      events = await this.repository.transaction(async (tx) => {
        const ctx: TakeContext = { tx, operatorId, now, events: [] };
        await this.repository.lockOperator(tx, operatorId);
        const task = await this.loadTask(ctx, taskId);
        await this.assertAvailable(ctx, task, freeChoice);
        const current = await this.liveLock(
          ctx,
          await this.locks.activeForTask(tx, taskId),
        );
        if (current?.lockedBy === operatorId) {
          await this.locks.touch(tx, current.id, now, expiresAt);
          return ctx.events;
        }
        if (!TAKEABLE_STATUSES.includes(task.status)) {
          throw new DomainException(ErrorCode.TASK_NOT_AVAILABLE);
        }
        if (current !== undefined) {
          throw await this.conflicts.taskLocked(tx, current, taskId);
        }
        await this.releaseMine(ctx, releaseCurrent);
        const lock = await this.locks.insert(tx, {
          taskId,
          lockedBy: operatorId,
          at: now,
          expiresAt,
        });
        await this.start(ctx, task, lock);
        return ctx.events;
      });
    } catch (error: unknown) {
      throw await this.raceError(error, taskId, operatorId);
    }
    await this.bus.publish(...events);
    return this.tasks.get(taskId, operatorId);
  }

  private async loadTask(ctx: TakeContext, taskId: string) {
    let task = await this.repository.taskForTake(ctx.tx, taskId);
    if (task === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    if (task.wave.status === WaveStatus.Closed || task.wave.endsAt <= ctx.now) {
      throw new DomainException(ErrorCode.WAVE_CLOSED);
    }
    // Истёкшая, но ещё не снятая тиком блокировка снимается сразу — маркет мог стать свободным.
    const lock = await this.locks.activeForTask(ctx.tx, taskId);
    if (lock !== undefined && (await this.liveLock(ctx, lock)) === undefined) {
      task = await this.repository.taskForTake(ctx.tx, taskId);
    }
    if (task === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return task;
  }

  /** 403 `TASK_NOT_AVAILABLE`: не мой и (свободный выбор выключен или регион чужой). */
  private async assertAvailable(
    ctx: TakeContext,
    task: TaskForTake,
    freeChoice: boolean,
  ): Promise<void> {
    if (task.operatorId === ctx.operatorId) {
      return;
    }
    const takeFree =
      isFreeForTake(task) &&
      freeChoice &&
      (await this.repository.worksInRegion(
        ctx.tx,
        ctx.operatorId,
        task.regionId,
      ));
    if (!takeFree) {
      throw new DomainException(ErrorCode.TASK_NOT_AVAILABLE);
    }
  }

  /** Блокировка, если она ещё действует; истёкшая снимается с причиной `expired`. */
  private async liveLock(
    ctx: TakeContext,
    lock: LockRow | undefined,
  ): Promise<LockRow | undefined> {
    if (lock === undefined || lock.expiresAt > ctx.now) {
      return lock;
    }
    const released = await this.releaser.release(ctx.tx, lock, {
      at: lock.expiresAt,
      reason: LockReleaseReason.Expired,
      by: null,
    });
    if (released !== null) {
      ctx.events.push(...releaseEvents(released, ctx.now.toISOString()));
    }
    return undefined;
  }

  /** Мой другой маркет: освободить (`release_current`) или 409 `OPERATOR_HAS_ACTIVE_TASK`. */
  private async releaseMine(
    ctx: TakeContext,
    releaseCurrent: boolean,
  ): Promise<void> {
    const mine = await this.liveLock(
      ctx,
      await this.locks.activeForOperator(ctx.tx, ctx.operatorId),
    );
    if (mine === undefined) {
      return;
    }
    if (!releaseCurrent) {
      throw await this.conflicts.hasActiveTask(ctx.tx, mine.taskId);
    }
    const released = await this.releaser.release(ctx.tx, mine, {
      at: ctx.now,
      reason: LockReleaseReason.Released,
      by: null,
    });
    if (released !== null) {
      ctx.events.push(...releaseEvents(released, ctx.now.toISOString()));
    }
  }

  private async start(
    ctx: TakeContext,
    task: TaskForTake,
    lock: LockRow,
  ): Promise<void> {
    const status =
      task.status === MarketStatus.NotStarted
        ? MarketStatus.InProgress
        : task.status;
    await this.repository.startTask(ctx.tx, task.id, {
      at: ctx.now,
      status,
      selfPickBy: isFreeForTake(task) ? ctx.operatorId : null,
    });
    const occurredAt = ctx.now.toISOString();
    const base = {
      taskId: task.id,
      waveId: task.waveId,
      regionId: task.regionId,
      occurredAt,
    };
    ctx.events.push(
      {
        ...base,
        type: DomainEventType.TaskLocked,
        operatorId: ctx.operatorId,
        expiresAt: lock.expiresAt.toISOString(),
      },
      { ...base, type: DomainEventType.TaskChanged, status },
    );
  }

  /** Гонка, которую поймал уникальный индекс: 409 с данными того, кто успел первым. */
  private async raceError(
    error: unknown,
    taskId: string,
    operatorId: string,
  ): Promise<unknown> {
    const constraint = uniqueViolationConstraint(error);
    if (constraint === undefined) {
      return error;
    }
    return this.repository.transaction(async (tx) => {
      if (constraint === OPERATOR_LOCK_INDEX) {
        const mine = await this.locks.activeForOperator(tx, operatorId);
        return mine === undefined
          ? error
          : this.conflicts.hasActiveTask(tx, mine.taskId);
      }
      return constraint === TASK_LOCK_INDEX
        ? this.conflicts.taskLocked(
            tx,
            await this.locks.activeForTask(tx, taskId),
            taskId,
          )
        : error;
    });
  }
}
