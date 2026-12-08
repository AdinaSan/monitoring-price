import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, inArray, sql } from 'drizzle-orm';
import {
  type MarketStatus,
  RowEventAction,
  RowStatus,
} from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  rowEvents,
  skus,
  stores,
  taskRows,
  tasks,
} from '../../database/schema';
import { EMPTY_ROW_COUNTS, type RowCounts } from './domain/market-rules';

/** Действия, после которых сотрудник считается проверявшим строки маркета (четыре глаза). */
const REVIEW_ACTIONS = [
  RowEventAction.Accept,
  RowEventAction.Edit,
  RowEventAction.Return,
] as const;

const TASK_COLUMNS = {
  id: tasks.id,
  waveId: tasks.waveId,
  regionId: tasks.regionId,
  storeId: tasks.storeId,
  operatorId: tasks.operatorId,
  status: tasks.status,
  sentToApprovalAt: tasks.sentToApprovalAt,
  sentToApprovalBy: tasks.sentToApprovalBy,
  approvedAt: tasks.approvedAt,
  version: tasks.version,
  storeName: stores.name,
};

export type ReviewTask = NonNullable<
  Awaited<ReturnType<ReviewWritesRepository['lockTask']>>
>;

/** Изменения строки офисом: поля и новая версия. */
export interface RowReviewPatch {
  status: RowStatus;
  shelfPrice?: number | null;
  regularPrice?: number | null;
  reviewed: boolean;
}

/** Запись проверки офиса (BE-5.03…5.06): строки и маркет под `FOR UPDATE`, версии для 409. */
@Injectable()
export class ReviewWritesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async lockTask(tx: DbExecutor, taskId: string) {
    const [task] = await tx
      .select(TASK_COLUMNS)
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, taskId))
      .for('update', { of: tasks });
    return task;
  }

  /** Строки под блокировкой, вместе с их заданием (одно задание на всех — проверяет сервис). */
  async lockRows(tx: DbExecutor, rowIds: readonly string[]) {
    if (rowIds.length === 0) return [];
    return tx
      .select({ row: taskRows, skuName: skus.name })
      .from(taskRows)
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .where(inArray(taskRows.id, [...rowIds]))
      .for('update', { of: taskRows });
  }

  async updateRow(
    tx: DbExecutor,
    rowId: string,
    patch: RowReviewPatch,
    actor: { actorId: string; now: Date },
  ) {
    const [row] = await tx
      .update(taskRows)
      .set({
        status: patch.status,
        ...(patch.shelfPrice === undefined
          ? {}
          : { shelfPrice: patch.shelfPrice }),
        ...(patch.regularPrice === undefined
          ? {}
          : { regularPrice: patch.regularPrice }),
        ...(patch.reviewed
          ? { reviewedBy: actor.actorId, reviewedAt: actor.now }
          : {}),
        updatedAt: actor.now,
        version: sql`${taskRows.version} + 1`,
      })
      .where(eq(taskRows.id, rowId))
      .returning();
    if (row === undefined) throw new Error(`Row ${rowId} was not updated`);
    return row;
  }

  /**
   * «Принять выбранные» одним запросом (BE-6.03): статус «Проверено офисом», кто и когда
   * проверил, версия +1 — как `updateRow` с `reviewed`, но для всех строк сразу.
   */
  async acceptRows(
    tx: DbExecutor,
    rowIds: readonly string[],
    actor: { actorId: string; now: Date },
  ) {
    if (rowIds.length === 0) return [];
    return tx
      .update(taskRows)
      .set({
        status: RowStatus.OfficeChecked,
        reviewedBy: actor.actorId,
        reviewedAt: actor.now,
        updatedAt: actor.now,
        version: sql`${taskRows.version} + 1`,
      })
      .where(inArray(taskRows.id, [...rowIds]))
      .returning();
  }

  async setTask(
    tx: DbExecutor,
    taskId: string,
    values: {
      status?: MarketStatus;
      sentToApprovalAt?: Date;
      sentToApprovalBy?: string;
      approvedAt?: Date;
      approvedBy?: string;
    },
    now: Date,
  ): Promise<void> {
    await tx
      .update(tasks)
      .set({ ...values, updatedAt: now, version: sql`${tasks.version} + 1` })
      .where(eq(tasks.id, taskId));
  }

  async rowCounts(tx: DbExecutor, taskId: string): Promise<RowCounts> {
    const rows = await tx
      .select({ status: taskRows.status, n: count() })
      .from(taskRows)
      .where(eq(taskRows.taskId, taskId))
      .groupBy(taskRows.status);
    const counts = { ...EMPTY_ROW_COUNTS };
    for (const { status, n } of rows) counts[status] = n;
    return counts;
  }

  /** Кто принимал, правил или возвращал строки маркета. */
  async reviewers(
    taskId: string,
    executor: DbExecutor = this.db,
  ): Promise<Set<string>> {
    const rows = await executor
      .selectDistinct({ actorId: rowEvents.actorId })
      .from(rowEvents)
      .innerJoin(taskRows, eq(taskRows.id, rowEvents.rowId))
      .where(
        and(
          eq(taskRows.taskId, taskId),
          inArray(rowEvents.action, [...REVIEW_ACTIONS]),
        ),
      );
    return new Set(
      rows.flatMap((row) => (row.actorId === null ? [] : [row.actorId])),
    );
  }
}
