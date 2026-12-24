import { Injectable } from '@nestjs/common';
import { aliasedTable, and, eq } from 'drizzle-orm';
import type { DbExecutor } from '../../../database/database.types';
import {
  basketItems,
  basketRegionStores,
  ourStorePrices,
  stores,
  taskRows,
  tasks,
  waves,
} from '../../../database/schema';

const anchorPrices = aliasedTable(ourStorePrices, 'anchor_prices');

/**
 * Цена Korzinka, с которой сравнивается цена строки (BE-4.12, BE-2.17; ТЗ §6 «Наша цена»):
 * парный зональный магазин маркета (K097, K083, K102 у базаров) → опорный магазин корзины
 * в регионе маркета → РЦ из версии корзины волны; берётся первая заданная цена. Для проверок
 * на сервере и для «Проверки» офиса — в API оператора не уходит.
 */
@Injectable()
export class OurPricesRepository {
  async forRow(tx: DbExecutor, rowId: string): Promise<number | null> {
    const [found] = await this.prices(tx)
      .where(eq(taskRows.id, rowId))
      .limit(1);
    return found === undefined ? null : firstPrice(found);
  }

  /** Цены Korzinka всех строк маркета (задания): для «Проверки» офиса, где наша цена видна рядом. */
  async forTask(
    executor: DbExecutor,
    taskId: string,
  ): Promise<Map<string, number | null>> {
    const found = await this.prices(executor).where(
      eq(taskRows.taskId, taskId),
    );
    return new Map(found.map((row) => [row.rowId, firstPrice(row)]));
  }

  private prices(executor: DbExecutor) {
    return executor
      .select({
        rowId: taskRows.id,
        basketPrice: basketItems.ourPrice,
        storePrice: ourStorePrices.price,
        anchorPrice: anchorPrices.price,
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(stores, eq(stores.id, taskRows.storeId))
      .innerJoin(
        basketItems,
        and(
          eq(basketItems.versionId, waves.basketVersionId),
          eq(basketItems.skuId, taskRows.skuId),
        ),
      )
      .leftJoin(
        ourStorePrices,
        and(
          eq(ourStorePrices.basketItemId, basketItems.id),
          eq(ourStorePrices.ourStoreId, stores.ourStoreId),
        ),
      )
      .leftJoin(
        basketRegionStores,
        and(
          eq(basketRegionStores.basketId, waves.basketId),
          eq(basketRegionStores.regionId, tasks.regionId),
        ),
      )
      .leftJoin(
        anchorPrices,
        and(
          eq(anchorPrices.basketItemId, basketItems.id),
          eq(anchorPrices.ourStoreId, basketRegionStores.ourStoreId),
        ),
      );
  }
}

interface PriceSources {
  basketPrice: number | null;
  storePrice: number | null;
  anchorPrice: number | null;
}

/** Парный магазин маркета → опорный магазин региона → РЦ версии корзины. */
function firstPrice(found: PriceSources): number | null {
  return found.storePrice ?? found.anchorPrice ?? found.basketPrice ?? null;
}
