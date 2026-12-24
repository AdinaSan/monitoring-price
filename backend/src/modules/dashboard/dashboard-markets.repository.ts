import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { RowStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  baskets,
  chains,
  stores,
  taskLocks,
  taskRows,
  tasks,
  users,
  waves,
} from '../../database/schema';
import { visibleRegion, visibleTasksOf } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';

const store = {
  id: stores.id,
  name: stores.name,
  chainName: chains.name,
  kind: chains.kind,
};

/** Задания для матрицы покрытия и активные блокировки для «Сейчас в маркетах» (BE-5.09). */
@Injectable()
export class DashboardMarketsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  matrixTasks(waveIds: readonly string[], visibility: WaveVisibility) {
    return this.db
      .select({
        taskId: tasks.id,
        status: tasks.status,
        regionId: tasks.regionId,
        basketId: waves.basketId,
        waveId: waves.id,
        operatorId: tasks.operatorId,
        operatorName: users.fullName,
        store,
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .leftJoin(users, eq(users.id, tasks.operatorId))
      .where(visibleTasksOf(waveIds, visibility))
      .orderBy(
        asc(chains.name),
        asc(stores.name),
        asc(stores.id),
        asc(baskets.code),
        asc(waves.startsAt),
        asc(waves.id),
      );
  }

  /** Строк в задании и сколько отмечено — одним запросом на все задания. */
  async rowCounts(
    taskIds: readonly string[],
  ): Promise<Map<string, { total: number; marked: number }>> {
    if (taskIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        taskId: taskRows.taskId,
        total: count(),
        marked:
          sql<number>`count(*) filter (where ${taskRows.status} <> ${RowStatus.NotMarked})`.mapWith(
            Number,
          ),
      })
      .from(taskRows)
      .where(inArray(taskRows.taskId, [...taskIds]))
      .groupBy(taskRows.taskId);
    return new Map(
      rows.map((row) => [row.taskId, { total: row.total, marked: row.marked }]),
    );
  }

  /**
   * Активные блокировки в регионах пользователя — по сроку автоосвобождения. Истёкшая, но ещё
   * не снятая фоновой задачей блокировка не показывается (маркет уже свободен).
   */
  liveLocks(visibility: WaveVisibility, now: Date) {
    return this.db
      .select({
        taskId: tasks.id,
        regionId: tasks.regionId,
        operator: { id: users.id, fullName: users.fullName },
        store,
        basket: { id: baskets.id, code: baskets.code, name: baskets.name },
        wave: { id: waves.id, isoYear: waves.isoYear, number: waves.number },
        lockedAt: taskLocks.lockedAt,
        lastActivityAt: taskLocks.lastActivityAt,
        expiresAt: taskLocks.expiresAt,
      })
      .from(taskLocks)
      .innerJoin(tasks, eq(tasks.id, taskLocks.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .innerJoin(users, eq(users.id, taskLocks.lockedBy))
      .where(
        and(
          isNull(taskLocks.releasedAt),
          gt(taskLocks.expiresAt, now),
          visibleRegion(visibility),
        ),
      )
      .orderBy(asc(taskLocks.expiresAt), asc(taskLocks.id));
  }
}
