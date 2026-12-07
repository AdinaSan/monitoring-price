import { Injectable } from '@nestjs/common';
import {
  DomainEventType,
  type DomainEvent,
} from '../../common/events/domain-events';
import {
  AssignmentKind,
  type LockReleaseReason,
  MarketStatus,
} from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import {
  type LockClosing,
  type LockRow,
  TaskLocksRepository,
} from './task-locks.repository';

/** Итог освобождения маркета — для событий после коммита. */
export interface ReleasedLock {
  lockId: string;
  taskId: string;
  waveId: string;
  regionId: string;
  /** Кто держал блокировку. */
  operatorId: string;
  reason: LockReleaseReason;
  /** Статус маркета после освобождения. */
  status: MarketStatus;
  /** Изменился статус или назначение задания (нужно событие `task.changed`). */
  taskChanged: boolean;
}

/**
 * Освобождение маркета (BE-3.02, BE-3.03) — общее для оператора, автоосвобождения и офиса.
 * Внутри транзакции вызывающего: блокировка закрывается (если ещё активна), данные строк
 * сохраняются; «В работе» без единой отмеченной строки возвращается в «Не начат»
 * (контракт `POST /tasks/{id}/release`), маркет, взятый в режиме свободного выбора, снова
 * становится свободным — его может взять другой оператор с сохранёнными данными.
 */
@Injectable()
export class LockReleaser {
  constructor(private readonly repository: TaskLocksRepository) {}

  async release(
    tx: DbExecutor,
    lock: LockRow,
    closing: LockClosing,
  ): Promise<ReleasedLock | null> {
    const closed = await this.repository.close(tx, lock.id, closing);
    if (closed === undefined) {
      return null;
    }
    const task = await this.repository.taskForRelease(tx, lock.taskId);
    if (task === undefined) {
      throw new Error(`Task ${lock.taskId} of lock ${lock.id} is missing`);
    }
    const backToNotStarted =
      task.status === MarketStatus.InProgress &&
      !(await this.repository.hasEnteredRows(tx, task.id));
    const unassign = task.assignmentKind === AssignmentKind.SelfPicked;
    const status = backToNotStarted ? MarketStatus.NotStarted : task.status;
    const taskChanged = backToNotStarted || unassign;
    if (taskChanged) {
      await this.repository.resetTask(tx, task.id, { status, unassign });
    }
    return {
      lockId: lock.id,
      taskId: task.id,
      waveId: task.waveId,
      regionId: task.regionId,
      operatorId: lock.lockedBy,
      reason: closing.reason,
      status,
      taskChanged,
    };
  }
}

/** Доменные события освобождения: `task.released` и, если поменялось задание, `task.changed`. */
export function releaseEvents(
  released: ReleasedLock,
  occurredAt: string,
): DomainEvent[] {
  const events: DomainEvent[] = [
    {
      type: DomainEventType.TaskReleased,
      taskId: released.taskId,
      waveId: released.waveId,
      regionId: released.regionId,
      operatorId: released.operatorId,
      reason: released.reason,
      occurredAt,
    },
  ];
  if (released.taskChanged) {
    events.push({
      type: DomainEventType.TaskChanged,
      taskId: released.taskId,
      waveId: released.waveId,
      regionId: released.regionId,
      status: released.status,
      occurredAt,
    });
  }
  return events;
}
