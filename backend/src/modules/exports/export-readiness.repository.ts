import { Inject, Injectable } from '@nestjs/common';
import { and, countDistinct, eq, inArray, ne, sql } from 'drizzle-orm';
import { MarketStatus, RowStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { taskRows, tasks } from '../../database/schema';

/** Сколько маркетов сбора и сколько из них попадёт в файл. */
export interface ExportMarketCounts {
  total: number;
  approved: number;
  /** Маркеты, где отмечена хотя бы одна строка, — основа черновика. */
  withPrices: number;
}

/** Готовность сбора к выгрузке: счётчики маркетов по регионам. */
@Injectable()
export class ExportReadinessRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** `regionIds = null` — все регионы. */
  async markets(
    waveId: string,
    regionIds: readonly string[] | null,
  ): Promise<ExportMarketCounts> {
    if (regionIds?.length === 0)
      return { total: 0, approved: 0, withPrices: 0 };
    const [counts] = await this.db
      .select({
        total: countDistinct(tasks.id),
        approved:
          sql<number>`count(distinct ${tasks.id}) filter (where ${tasks.status} = ${MarketStatus.Approved})`.mapWith(
            Number,
          ),
        withPrices: countDistinct(taskRows.taskId),
      })
      .from(tasks)
      .leftJoin(
        taskRows,
        and(
          eq(taskRows.taskId, tasks.id),
          ne(taskRows.status, RowStatus.NotMarked),
        ),
      )
      .where(
        and(
          eq(tasks.waveId, waveId),
          regionIds === null
            ? undefined
            : inArray(tasks.regionId, [...regionIds]),
        ),
      );
    return counts ?? { total: 0, approved: 0, withPrices: 0 };
  }
}
