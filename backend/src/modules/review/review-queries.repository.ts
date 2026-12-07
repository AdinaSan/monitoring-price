import { Inject, Injectable } from '@nestjs/common';
import {
  aliasedTable,
  and,
  asc,
  count,
  eq,
  inArray,
  type SQL,
} from 'drizzle-orm';
import type { MarketStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  basketItems,
  categories,
  chains,
  skus,
  stores,
  taskRows,
  tasks,
  users,
  waves,
} from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import { EMPTY_ROW_COUNTS, type RowCounts } from './domain/market-rules';

const operator = aliasedTable(users, 'operator');
const sender = aliasedTable(users, 'sender');

/** Чтение для экрана «Проверка» (BE-5.01, BE-5.02). */
@Injectable()
export class ReviewQueriesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  stores(filter: {
    waveId: string;
    status: MarketStatus | undefined;
    regionId: string | undefined;
    scope: RegionScope;
  }) {
    const conditions: SQL[] = [eq(tasks.waveId, filter.waveId)];
    if (filter.status !== undefined)
      conditions.push(eq(tasks.status, filter.status));
    if (filter.regionId !== undefined)
      conditions.push(eq(tasks.regionId, filter.regionId));
    const region = filter.scope.whereRegion(tasks.regionId);
    if (region !== undefined) conditions.push(region);
    return this.db
      .select({
        task: tasks,
        storeName: stores.name,
        chainName: chains.name,
        chainKind: chains.kind,
        operatorName: operator.fullName,
        senderName: sender.fullName,
        waveYear: waves.isoYear,
        waveNumber: waves.number,
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .leftJoin(operator, eq(operator.id, tasks.operatorId))
      .leftJoin(sender, eq(sender.id, tasks.sentToApprovalBy))
      .where(and(...conditions))
      .orderBy(asc(chains.name), asc(stores.name));
  }

  async rowCounts(taskIds: readonly string[]): Promise<Map<string, RowCounts>> {
    const result = new Map<string, RowCounts>();
    if (taskIds.length === 0) return result;
    const rows = await this.db
      .select({ taskId: taskRows.taskId, status: taskRows.status, n: count() })
      .from(taskRows)
      .where(inArray(taskRows.taskId, [...taskIds]))
      .groupBy(taskRows.taskId, taskRows.status);
    for (const { taskId, status, n } of rows) {
      result.set(taskId, {
        ...(result.get(taskId) ?? EMPTY_ROW_COUNTS),
        [status]: n,
      });
    }
    return result;
  }

  async task(taskId: string) {
    const [task] = await this.db
      .select({ id: tasks.id, regionId: tasks.regionId })
      .from(tasks)
      .where(eq(tasks.id, taskId));
    return task;
  }

  rows(taskId: string) {
    return this.db
      .select({
        row: taskRows,
        skuCode: skus.code,
        skuName: skus.name,
        packQty: skus.packQty,
        packUnit: skus.packUnit,
        categoryId: skus.categoryId,
        categoryRu: categories.nameRu,
        categoryUz: categories.nameUz,
        categoryEn: categories.nameEn,
      })
      .from(taskRows)
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .innerJoin(basketItems, eq(basketItems.id, taskRows.basketItemId))
      .leftJoin(categories, eq(categories.id, skus.categoryId))
      .where(eq(taskRows.taskId, taskId))
      .orderBy(asc(basketItems.sortOrder), asc(skus.name));
  }
}
