import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  ne,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { RowStatus } from '../../../common/enums';
import { containsPattern } from '../../../common/utils/like-pattern';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import {
  basketItems,
  categories,
  skus,
  taskRows,
} from '../../../database/schema';

export interface TaskRowsFilter {
  categoryId?: string;
  statuses?: readonly RowStatus[];
  search?: string;
}

/** Поля SKU для `AppRow.sku` (без цен Korzinka и коммерческих данных). */
export const ROW_SKU_COLUMNS = {
  id: skus.id,
  code: skus.code,
  name: skus.name,
  packQty: skus.packQty,
  packUnit: skus.packUnit,
  spec: skus.spec,
  ean: skus.ean,
  categoryId: skus.categoryId,
};

export type RowRecord = Awaited<
  ReturnType<TaskRowsQueryRepository['rows']>
>[number];

/** Строки задания и категории для экрана «Список SKU» (BE-3.04). */
@Injectable()
export class TaskRowsQueryRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  rows(taskId: string, filter: TaskRowsFilter, executor: DbExecutor = this.db) {
    return executor
      .select({ row: taskRows, sku: ROW_SKU_COLUMNS })
      .from(taskRows)
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .innerJoin(basketItems, eq(basketItems.id, taskRows.basketItemId))
      .where(and(eq(taskRows.taskId, taskId), ...this.conditions(filter)))
      .orderBy(asc(basketItems.sortOrder), asc(skus.code));
  }

  /** Категории задания со счётчиками: всего и отмечено (не `not_marked`). */
  categories(taskId: string, executor: DbExecutor = this.db) {
    return executor
      .select({
        id: categories.id,
        nameRu: categories.nameRu,
        nameUz: categories.nameUz,
        nameEn: categories.nameEn,
        total: count(),
        done: sql<number>`(count(*) filter (where ${ne(taskRows.status, RowStatus.NotMarked)}))::int`,
      })
      .from(taskRows)
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .innerJoin(categories, eq(categories.id, skus.categoryId))
      .where(and(eq(taskRows.taskId, taskId), isNotNull(skus.categoryId)))
      .groupBy(categories.id)
      .orderBy(asc(categories.nameRu));
  }

  private conditions(filter: TaskRowsFilter): (SQL | undefined)[] {
    const pattern =
      filter.search === undefined ? undefined : containsPattern(filter.search);
    return [
      filter.categoryId === undefined
        ? undefined
        : eq(skus.categoryId, filter.categoryId),
      filter.statuses === undefined || filter.statuses.length === 0
        ? undefined
        : inArray(taskRows.status, [...filter.statuses]),
      pattern === undefined
        ? undefined
        : or(
            ilike(skus.name, pattern),
            ilike(skus.code, pattern),
            ilike(skus.ean, pattern),
          ),
    ];
  }
}
