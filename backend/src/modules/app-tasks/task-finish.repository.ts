import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, ne, sql } from 'drizzle-orm';
import { MarketStatus, RowStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { DbExecutor, Database } from '../../database/database.types';
import { rowPhotos, stores, taskRows, tasks } from '../../database/schema';

export interface FinishCounts {
  total: number;
  marked: number;
  warnings: number;
  photos: number;
}

/** Данные для «Завершить сбор» (BE-4.07): задание под блокировкой и счётчики строк. */
@Injectable()
export class TaskFinishRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async task(tx: DbExecutor, taskId: string) {
    const [row] = await tx
      .select({
        id: tasks.id,
        waveId: tasks.waveId,
        regionId: tasks.regionId,
        status: tasks.status,
        startedAt: tasks.startedAt,
        collectedAt: tasks.collectedAt,
        collectedBy: tasks.collectedBy,
        storeName: stores.name,
      })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, taskId))
      .for('update', { of: tasks });
    return row;
  }

  async counts(tx: DbExecutor, taskId: string): Promise<FinishCounts> {
    const [rows] = await tx
      .select({
        total: count(),
        marked: sql<number>`count(*) filter (where ${taskRows.status} <> ${RowStatus.NotMarked})::int`,
        warnings: sql<number>`count(*) filter (where cardinality(${taskRows.warnings}) > 0)::int`,
      })
      .from(taskRows)
      .where(eq(taskRows.taskId, taskId));
    const [photos] = await tx
      .select({
        photos: sql<number>`count(distinct ${rowPhotos.photoId})::int`,
      })
      .from(rowPhotos)
      .innerJoin(taskRows, eq(taskRows.id, rowPhotos.rowId))
      .where(eq(taskRows.taskId, taskId));
    return {
      total: rows?.total ?? 0,
      marked: rows?.marked ?? 0,
      warnings: rows?.warnings ?? 0,
      photos: photos?.photos ?? 0,
    };
  }

  async markCollected(
    tx: DbExecutor,
    taskId: string,
    operatorId: string,
    at: Date,
  ) {
    await tx
      .update(tasks)
      .set({
        status: MarketStatus.Collected,
        collectedAt: at,
        collectedBy: operatorId,
        updatedAt: at,
        version: sql`${tasks.version} + 1`,
      })
      .where(
        and(eq(tasks.id, taskId), ne(tasks.status, MarketStatus.Collected)),
      );
  }
}
