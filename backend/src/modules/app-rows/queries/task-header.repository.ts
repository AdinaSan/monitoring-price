import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, isNull, sql } from 'drizzle-orm';
import { RowStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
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
} from '../../../database/schema';

export type TaskHeader = NonNullable<
  Awaited<ReturnType<TaskHeaderRepository['find']>>
>;

export interface TaskProgress {
  done: number;
  total: number;
  attention: number;
  rework: number;
}

const countWhere = (status: RowStatus) =>
  sql<number>`(count(*) filter (where ${taskRows.status} = ${status}))::int`;

/** Шапка задания для `AppTask`: волна, корзина, маркет, блокировка, прогресс; профиль оператора. */
@Injectable()
export class TaskHeaderRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async find(taskId: string, executor: DbExecutor = this.db) {
    const [row] = await executor
      .select({
        task: {
          id: tasks.id,
          status: tasks.status,
          regionId: tasks.regionId,
          operatorId: tasks.operatorId,
          assignmentKind: tasks.assignmentKind,
        },
        wave: {
          id: waves.id,
          isoYear: waves.isoYear,
          number: waves.number,
          startsAt: waves.startsAt,
          endsAt: waves.endsAt,
          status: waves.status,
        },
        basket: { id: baskets.id, code: baskets.code, name: baskets.name },
        store: { id: stores.id, name: stores.name, address: stores.address },
        chain: { name: chains.name, kind: chains.kind },
        lock: {
          lockedBy: taskLocks.lockedBy,
          lockedAt: taskLocks.lockedAt,
          lastActivityAt: taskLocks.lastActivityAt,
          expiresAt: taskLocks.expiresAt,
        },
        lockedByName: users.fullName,
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .leftJoin(
        taskLocks,
        and(eq(taskLocks.taskId, tasks.id), isNull(taskLocks.releasedAt)),
      )
      .leftJoin(users, eq(users.id, taskLocks.lockedBy))
      .where(eq(tasks.id, taskId));
    return row;
  }

  async progress(
    taskId: string,
    executor: DbExecutor = this.db,
  ): Promise<TaskProgress> {
    const [row] = await executor
      .select({
        total: count(),
        notMarked: countWhere(RowStatus.NotMarked),
        attention: countWhere(RowStatus.Attention),
        rework: countWhere(RowStatus.Rework),
      })
      .from(taskRows)
      .where(eq(taskRows.taskId, taskId));
    const total = row?.total ?? 0;
    return {
      total,
      done: total - (row?.notMarked ?? 0),
      attention: row?.attention ?? 0,
      rework: row?.rework ?? 0,
    };
  }

  /** Язык и регионы оператора — для названий категорий и права смотреть свободный маркет. */
  async operator(operatorId: string) {
    const [profile, regions] = await Promise.all([
      this.db
        .select({ locale: users.locale })
        .from(users)
        .where(eq(users.id, operatorId)),
      this.db
        .select({ regionId: userRegions.regionId })
        .from(userRegions)
        .where(eq(userRegions.userId, operatorId)),
    ]);
    return {
      locale: profile[0]?.locale,
      regionIds: regions.map((region) => region.regionId),
    };
  }
}
