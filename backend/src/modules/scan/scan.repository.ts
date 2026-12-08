import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { RowAvailability } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  scanEanBindings,
  skus,
  stores,
  taskRows,
  tasks,
} from '../../database/schema';
import type {
  AnalogFields,
  EanBinding,
  ScanTaskRow,
  TaskScanScope,
} from './entities/scan.entities';

/** Запросы сканера: строки задания с `sku.ean`, привязки штрихкодов, поля аналога строки. */
@Injectable()
export class ScanRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Сеть и регион маркета задания — ключ привязки; `undefined` — задания нет. */
  async scope(
    taskId: string,
    executor: DbExecutor = this.db,
  ): Promise<TaskScanScope | undefined> {
    const [row] = await executor
      .select({ chainId: stores.chainId, regionId: tasks.regionId })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, taskId));
    return row;
  }

  /** Все строки задания с каталожным штрихкодом SKU (до ~500 на задание). */
  async taskRows(
    taskId: string,
    executor: DbExecutor = this.db,
  ): Promise<ScanTaskRow[]> {
    return executor
      .select({ rowId: taskRows.id, skuId: taskRows.skuId, skuEan: skus.ean })
      .from(taskRows)
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .where(eq(taskRows.taskId, taskId));
  }

  async binding(
    ean: string,
    scope: TaskScanScope,
    executor: DbExecutor = this.db,
  ): Promise<EanBinding | undefined> {
    const [row] = await executor
      .select({
        skuId: scanEanBindings.skuId,
        sourceRowId: scanEanBindings.sourceRowId,
      })
      .from(scanEanBindings)
      .where(
        and(
          eq(scanEanBindings.ean, ean),
          eq(scanEanBindings.chainId, scope.chainId),
          eq(scanEanBindings.regionId, scope.regionId),
        ),
      );
    return row;
  }

  /**
   * Поля аналога строки-источника: только если строка сохранена с наличием «Аналог»;
   * иначе (строки нет, другое наличие) — `null`.
   */
  async analogOfRow(
    rowId: string,
    executor: DbExecutor = this.db,
  ): Promise<AnalogFields | null> {
    const [row] = await executor
      .select({
        availability: taskRows.availability,
        brand: taskRows.analogBrand,
        description: taskRows.analogDescription,
        packQty: taskRows.analogPackQty,
        packUnit: taskRows.analogPackUnit,
      })
      .from(taskRows)
      .where(eq(taskRows.id, rowId));
    if (row?.availability !== RowAvailability.Analog) return null;
    return {
      brand: row.brand,
      description: row.description,
      packQty: row.packQty,
      packUnit: row.packUnit,
    };
  }

  /** Запоминает привязку; тот же ключ (ean, сеть, регион) заменяется — последняя побеждает. */
  async upsertBinding(
    executor: DbExecutor,
    binding: {
      ean: string;
      scope: TaskScanScope;
      skuId: string;
      sourceRowId: string;
      operatorId: string;
      now: Date;
    },
  ): Promise<void> {
    const values = {
      skuId: binding.skuId,
      sourceRowId: binding.sourceRowId,
      boundBy: binding.operatorId,
      boundAt: binding.now,
      updatedAt: binding.now,
    };
    await executor
      .insert(scanEanBindings)
      .values({
        ean: binding.ean,
        chainId: binding.scope.chainId,
        regionId: binding.scope.regionId,
        ...values,
      })
      .onConflictDoUpdate({
        target: [
          scanEanBindings.ean,
          scanEanBindings.chainId,
          scanEanBindings.regionId,
        ],
        set: values,
      });
  }
}
