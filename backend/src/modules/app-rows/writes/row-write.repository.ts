import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { MarketStatus, RowStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import {
  basketItems,
  chains,
  promoTypes,
  skus,
  stores,
  taskRows,
  tasks,
} from '../../../database/schema';
import type { RowState } from '../../row-history/row-snapshot';
import { ROW_SKU_COLUMNS } from '../queries/task-rows-query.repository';

const TASK_COLUMNS = {
  id: tasks.id,
  waveId: tasks.waveId,
  regionId: tasks.regionId,
  status: tasks.status,
};

/** Какие строки задания отметить «Актуально». */
export type ActualTarget =
  | { rowIds: readonly string[] }
  | { categoryId: string; onlyNotMarked: boolean };

export interface RowWrite {
  state: RowState;
  operatorId: string;
  now: Date;
  /** Когда внесено на телефоне (офлайн-очередь); по умолчанию — `now`. */
  enteredAt?: Date;
}

/** Запись строк задания в транзакции: блокировка строк, обновление с версией, статус маркета. */
@Injectable()
export class RowWriteRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Строка с SKU и заданием под `FOR UPDATE` (строка), `undefined` — нет такой. */
  async lockRow(tx: DbExecutor, rowId: string) {
    const [record] = await tx
      .select({
        row: taskRows,
        sku: ROW_SKU_COLUMNS,
        task: TASK_COLUMNS,
        storeKind: chains.kind,
      })
      .from(taskRows)
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(stores, eq(stores.id, taskRows.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(eq(taskRows.id, rowId))
      .for('update', { of: taskRows });
    return record;
  }

  /** Тип промо есть, не в архиве и виден операторам (BE-4.03). */
  async promoTypeUsable(tx: DbExecutor, promoTypeId: string): Promise<boolean> {
    const [row] = await tx
      .select({ id: promoTypes.id })
      .from(promoTypes)
      .where(
        and(
          eq(promoTypes.id, promoTypeId),
          isNull(promoTypes.archivedAt),
          eq(promoTypes.isVisible, true),
        ),
      );
    return row !== undefined;
  }

  async findTask(tx: DbExecutor, taskId: string) {
    const [task] = await tx
      .select(TASK_COLUMNS)
      .from(tasks)
      .where(eq(tasks.id, taskId));
    return task;
  }

  /** Строки задания для «Актуально» под `FOR UPDATE`, в порядке состава корзины. */
  lockTargetRows(tx: DbExecutor, taskId: string, target: ActualTarget) {
    const scope =
      'rowIds' in target
        ? inArray(taskRows.id, [...target.rowIds])
        : and(
            eq(skus.categoryId, target.categoryId),
            target.onlyNotMarked
              ? eq(taskRows.status, RowStatus.NotMarked)
              : undefined,
          );
    return tx
      .select({ row: taskRows })
      .from(taskRows)
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .innerJoin(basketItems, eq(basketItems.id, taskRows.basketItemId))
      .where(and(eq(taskRows.taskId, taskId), scope))
      .orderBy(asc(basketItems.sortOrder), asc(taskRows.id))
      .for('update', { of: taskRows });
  }

  /** Новое состояние строки, автор ввода, версия +1. */
  async update(tx: DbExecutor, rowId: string, write: RowWrite) {
    const [row] = await tx
      .update(taskRows)
      .set({
        status: write.state.status,
        availability: write.state.availability,
        shelfPrice: write.state.shelfPrice,
        regularPrice: write.state.regularPrice,
        isPromo: write.state.isPromo,
        comment: write.state.comment,
        warnings: [...write.state.warnings],
        analogBrand: write.state.analogBrand,
        analogDescription: write.state.analogDescription,
        analogPackQty: write.state.analogPackQty,
        analogPackUnit: write.state.analogPackUnit,
        pricePerOurPack: write.state.pricePerOurPack,
        isBazaarRange: write.state.isBazaarRange,
        bazaarMinPrice: write.state.bazaarMinPrice,
        bazaarMaxPrice: write.state.bazaarMaxPrice,
        bazaarAvgPrice: write.state.bazaarAvgPrice,
        promoTypeId: write.state.promoTypeId,
        promoDiscountPercent: write.state.promoDiscountPercent,
        promoUntil: write.state.promoUntil,
        promoNote: write.state.promoNote,
        cardPrice: write.state.cardPrice,
        enteredBy: write.operatorId,
        enteredAt: write.enteredAt ?? write.now,
        updatedBy: write.operatorId,
        updatedAt: write.now,
        version: sql`${taskRows.version} + 1`,
      })
      .where(eq(taskRows.id, rowId))
      .returning();
    if (row === undefined) {
      throw new Error(`Task row ${rowId} disappeared inside its transaction`);
    }
    return row;
  }

  /** «Не начат» → «В работе» при первой записи; `true` — статус изменился. */
  async markInProgress(
    tx: DbExecutor,
    taskId: string,
    now: Date,
  ): Promise<boolean> {
    const updated = await tx
      .update(tasks)
      .set({
        status: MarketStatus.InProgress,
        startedAt: sql`coalesce(${tasks.startedAt}, ${now.toISOString()}::timestamptz)`,
        updatedAt: now,
        version: sql`${tasks.version} + 1`,
      })
      .where(
        and(eq(tasks.id, taskId), eq(tasks.status, MarketStatus.NotStarted)),
      )
      .returning({ id: tasks.id });
    return updated.length > 0;
  }

  /**
   * Пометка «офлайн-ввод не применён» (BE-4.06): версия строки не меняется — значения офиса
   * остаются, их правка не получит ложный конфликт версий.
   */
  async markOfflineConflict(tx: DbExecutor, rowId: string, now: Date) {
    const [row] = await tx
      .update(taskRows)
      .set({ offlineConflictAt: now })
      .where(eq(taskRows.id, rowId))
      .returning();
    if (row === undefined) {
      throw new Error(`Task row ${rowId} disappeared inside its transaction`);
    }
    return row;
  }
}
