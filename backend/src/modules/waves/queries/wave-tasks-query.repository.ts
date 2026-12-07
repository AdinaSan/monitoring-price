import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  inArray,
  isNull,
  ne,
  type SQL,
  sql,
} from 'drizzle-orm';
import { MarketStatus, RowStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import {
  chains,
  regions,
  stores,
  taskRows,
  tasks,
  users,
} from '../../../database/schema';
import type { RegionScope } from '../../access/region-scope';

export interface WaveTaskFilter {
  waveId: string;
  status?: MarketStatus;
  regionId?: string;
  operatorId?: string;
  unassigned?: boolean;
  unapproved?: boolean;
  scope: RegionScope;
  limit: number;
  offset: number;
}

export interface RowCounts {
  total: number;
  marked: number;
}

/** Задания волны для админки: маркет, регион, оператор, статус, счётчики строк. */
@Injectable()
export class WaveTasksQueryRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(filter: WaveTaskFilter) {
    const where = this.conditions(filter);
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          task: tasks,
          store: stores,
          chain: chains,
          region: regions,
          operatorName: users.fullName,
        })
        .from(tasks)
        .innerJoin(stores, eq(stores.id, tasks.storeId))
        .innerJoin(chains, eq(chains.id, stores.chainId))
        .innerJoin(regions, eq(regions.id, tasks.regionId))
        .leftJoin(users, eq(users.id, tasks.operatorId))
        .where(where)
        .orderBy(
          asc(regions.sortOrder),
          asc(chains.name),
          asc(stores.name),
          asc(tasks.id),
        )
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ value: count() }).from(tasks).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async rowCounts(taskIds: readonly string[]): Promise<Map<string, RowCounts>> {
    if (taskIds.length === 0) {
      return new Map();
    }
    const rows = await this.db
      .select({
        taskId: taskRows.taskId,
        total: count(),
        marked: sql<number>`(count(*) filter (where ${ne(taskRows.status, RowStatus.NotMarked)}))::int`,
      })
      .from(taskRows)
      .where(inArray(taskRows.taskId, [...taskIds]))
      .groupBy(taskRows.taskId);
    return new Map(
      rows.map((row) => [row.taskId, { total: row.total, marked: row.marked }]),
    );
  }

  private conditions(filter: WaveTaskFilter): SQL | undefined {
    return and(
      eq(tasks.waveId, filter.waveId),
      filter.scope.whereRegion(tasks.regionId),
      filter.status === undefined ? undefined : eq(tasks.status, filter.status),
      filter.regionId === undefined
        ? undefined
        : eq(tasks.regionId, filter.regionId),
      filter.operatorId === undefined
        ? undefined
        : eq(tasks.operatorId, filter.operatorId),
      filter.unassigned === true ? isNull(tasks.operatorId) : undefined,
      filter.unapproved === true
        ? ne(tasks.status, MarketStatus.Approved)
        : undefined,
    );
  }
}
