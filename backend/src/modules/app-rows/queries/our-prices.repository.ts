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
 * в регионе маркета → РЦ из версии корзины волны; берётся первая заданная цена. Только для
 * проверок на сервере — в API оператора не уходит.
 */
@Injectable()
export class OurPricesRepository {
  async forRow(tx: DbExecutor, rowId: string): Promise<number | null> {
    const [found] = await tx
      .select({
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
      )
      .where(eq(taskRows.id, rowId))
      .limit(1);
    if (found === undefined) return null;
    return found.storePrice ?? found.anchorPrice ?? found.basketPrice ?? null;
  }
}
