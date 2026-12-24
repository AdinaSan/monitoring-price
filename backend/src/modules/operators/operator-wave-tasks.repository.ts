import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { AssignmentKind, MarketStatus, WaveStatus } from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import { storeAssignments, tasks, waves } from '../../database/schema';
import { TAKEABLE_STATUSES } from '../locks/locks.constants';
import { TaskLocksRepository } from '../locks/task-locks.repository';

/** Задание, у которого сменился оператор или статус, — для события `task.changed`. */
export interface ChangedTask {
  id: string;
  waveId: string;
  regionId: string;
  status: MarketStatus;
}

const changedTask = {
  id: tasks.id,
  waveId: tasks.waveId,
  regionId: tasks.regionId,
  status: tasks.status,
};

/**
 * Задания идущих волн при отправке оператора в архив и возврате: не доделанные маркеты
 * становятся свободными (иначе их никто не увидит до конца волны), а постоянно закреплённые
 * возвращаются к оператору, если их ещё никто не взял.
 */
@Injectable()
export class OperatorWaveTasksRepository {
  constructor(private readonly locks: TaskLocksRepository) {}

  /** «Не начат», «В работе» и «На доработке» → свободны; внесённые строки остаются. */
  async releaseUnfinished(
    operatorId: string,
    tx: DbExecutor,
  ): Promise<ChangedTask[]> {
    const unfinished = await tx
      .select(changedTask)
      .from(tasks)
      .where(
        and(
          eq(tasks.operatorId, operatorId),
          inArray(tasks.status, [...TAKEABLE_STATUSES]),
          inArray(tasks.waveId, this.activeWaves(tx)),
        ),
      )
      .for('update');
    const released: ChangedTask[] = [];
    for (const task of unfinished) {
      const untouched =
        task.status === MarketStatus.InProgress &&
        !(await this.locks.hasEnteredRows(tx, task.id));
      const status = untouched ? MarketStatus.NotStarted : task.status;
      await this.locks.resetTask(tx, task.id, { status, unassign: true });
      released.push({ ...task, status });
    }
    return released;
  }

  /** Свободные не доделанные маркеты, закреплённые за оператором постоянно, в его регионах. */
  async reclaimPermanent(
    operatorId: string,
    regionIds: readonly string[],
    tx: DbExecutor,
  ): Promise<ChangedTask[]> {
    if (regionIds.length === 0) {
      return [];
    }
    const ownStores = tx
      .select({ id: storeAssignments.storeId })
      .from(storeAssignments)
      .where(
        and(
          eq(storeAssignments.operatorId, operatorId),
          isNull(storeAssignments.archivedAt),
        ),
      );
    return tx
      .update(tasks)
      .set({ operatorId, assignmentKind: AssignmentKind.Permanent })
      .where(
        and(
          isNull(tasks.operatorId),
          inArray(tasks.status, [...TAKEABLE_STATUSES]),
          inArray(tasks.regionId, [...regionIds]),
          inArray(tasks.storeId, ownStores),
          inArray(tasks.waveId, this.activeWaves(tx)),
        ),
      )
      .returning(changedTask);
  }

  private activeWaves(tx: DbExecutor) {
    return tx
      .select({ id: waves.id })
      .from(waves)
      .where(eq(waves.status, WaveStatus.Active));
  }
}
