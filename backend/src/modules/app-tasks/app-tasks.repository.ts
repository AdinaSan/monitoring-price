import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  count,
  eq,
  gt,
  inArray,
  isNull,
  ne,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RowStatus, WaveStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  baskets,
  chains,
  stores,
  taskLocks,
  taskRows,
  tasks,
  userRegions,
  users,
  waves,
} from '../../database/schema';
import { FREE_TASK_STATUSES } from '../locks/locks.constants';
import type { AppTaskProgress } from './dto/app-task.dto';

const lockHolder = alias(users, 'lock_holder');

const countWhere = (condition: SQL) =>
  sql<number>`(count(*) filter (where ${condition}))::int`;

/**
 * Чтение заданий для Mini App (BE-3.01): один запрос на список (задание, волна, корзина,
 * маркет, сеть, активная блокировка и имя её держателя) и один агрегат прогресса на все
 * задания — без N+1. Блокировка с наступившим `expires_at` считается снятой (до тика).
 * Закупка и оборот (`basket_item_commercials`) не подключаются никогда.
 */
@Injectable()
export class AppTasksRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Мои задания активных волн и (если `includeFree`) свободные маркеты моих регионов. */
  listForOperator(operatorId: string, now: Date, includeFree: boolean) {
    const myRegions = this.db
      .select({ regionId: userRegions.regionId })
      .from(userRegions)
      .where(eq(userRegions.userId, operatorId));
    const free = includeFree
      ? and(
          isNull(tasks.operatorId),
          inArray(tasks.status, [...FREE_TASK_STATUSES]),
          inArray(tasks.regionId, myRegions),
        )
      : undefined;
    return this.select(
      now,
      and(
        eq(waves.status, WaveStatus.Active),
        gt(waves.endsAt, now),
        or(
          eq(tasks.operatorId, operatorId),
          eq(taskLocks.lockedBy, operatorId),
          free,
        ),
      ),
    );
  }

  async findById(taskId: string, now: Date) {
    const [row] = await this.select(now, eq(tasks.id, taskId));
    return row;
  }

  /** Прогресс по строкам для набора заданий — один GROUP BY. */
  async progress(
    taskIds: readonly string[],
    executor: DbExecutor = this.db,
  ): Promise<Map<string, AppTaskProgress>> {
    if (taskIds.length === 0) {
      return new Map();
    }
    const rows = await executor
      .select({
        taskId: taskRows.taskId,
        total: count(),
        done: countWhere(ne(taskRows.status, RowStatus.NotMarked)),
        attention: countWhere(eq(taskRows.status, RowStatus.Attention)),
        rework: countWhere(eq(taskRows.status, RowStatus.Rework)),
      })
      .from(taskRows)
      .where(inArray(taskRows.taskId, [...taskIds]))
      .groupBy(taskRows.taskId);
    return new Map(
      rows.map((row) => [
        row.taskId,
        {
          done: row.done,
          total: row.total,
          attention: row.attention,
          rework: row.rework,
        },
      ]),
    );
  }

  private select(now: Date, where: SQL | undefined) {
    return this.db
      .select({
        id: tasks.id,
        status: tasks.status,
        operatorId: tasks.operatorId,
        assignmentKind: tasks.assignmentKind,
        regionId: tasks.regionId,
        wave: {
          id: waves.id,
          status: waves.status,
          isoYear: waves.isoYear,
          number: waves.number,
          startsAt: waves.startsAt,
          endsAt: waves.endsAt,
        },
        basket: { id: baskets.id, code: baskets.code, name: baskets.name },
        store: { id: stores.id, name: stores.name, address: stores.address },
        chain: { name: chains.name, kind: chains.kind },
        lock: {
          lockedBy: taskLocks.lockedBy,
          lockedAt: taskLocks.lockedAt,
          expiresAt: taskLocks.expiresAt,
          lastActivityAt: taskLocks.lastActivityAt,
        },
        lockHolderName: lockHolder.fullName,
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .leftJoin(
        taskLocks,
        and(
          eq(taskLocks.taskId, tasks.id),
          isNull(taskLocks.releasedAt),
          gt(taskLocks.expiresAt, now),
        ),
      )
      .leftJoin(lockHolder, eq(lockHolder.id, taskLocks.lockedBy))
      .where(where);
  }
}

export type AppTaskRecord = Awaited<
  ReturnType<AppTasksRepository['listForOperator']>
>[number];
