import { Inject, Injectable } from '@nestjs/common';
import { aliasedTable, and, eq } from 'drizzle-orm';
import { MarketStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  basketItemCommercials,
  basketItems,
  basketRegionStores,
  chains,
  ourStorePrices,
  promoTypes,
  skus,
  stores,
  taskRows,
  tasks,
  waves,
} from '../../database/schema';
import type { PiSourceRow } from './domain/pi-source-row';

const anchorPrices = aliasedTable(ourStorePrices, 'anchor_prices');

/**
 * Строки сбора волны для PI (BE-5.07): цены оператора, правило типа промо, вес SKU и наша цена —
 * парный зональный магазин → опорный магазин корзины в регионе → РЦ версии корзины (как BE-4.12).
 * Закупочная цена и объём продаж — коммерческая тайна: только для офиса.
 */
@Injectable()
export class PiSourceRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Строки волны; `skuId` — только один SKU (коллаж фото по SKU). */
  async forWave(
    waveId: string,
    executor: DbExecutor = this.db,
    skuId?: string,
  ): Promise<PiSourceRow[]> {
    const rows = await executor
      .select({
        rowId: taskRows.id,
        taskId: tasks.id,
        marketStatus: tasks.status,
        chainId: stores.chainId,
        chainKind: chains.kind,
        storeId: stores.id,
        storeRole: stores.role,
        regionId: tasks.regionId,
        skuId: taskRows.skuId,
        categoryId: skus.categoryId,
        kmNumber: skus.kmNumber,
        rowStatus: taskRows.status,
        availability: taskRows.availability,
        shelfPrice: taskRows.shelfPrice,
        regularPrice: taskRows.regularPrice,
        cardPrice: taskRows.cardPrice,
        isPromo: taskRows.isPromo,
        indexRule: promoTypes.indexRule,
        paidQty: promoTypes.paidQty,
        freeQty: promoTypes.freeQty,
        pricePerOurPack: taskRows.pricePerOurPack,
        isBazaarRange: taskRows.isBazaarRange,
        bazaarAvgPrice: taskRows.bazaarAvgPrice,
        basketPrice: basketItems.ourPrice,
        zonalPrice: ourStorePrices.price,
        anchorPrice: anchorPrices.price,
        salesQty: basketItemCommercials.salesQty,
        purchasePrice: basketItemCommercials.purchasePrice,
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(stores, eq(stores.id, taskRows.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .innerJoin(
        basketItems,
        and(
          eq(basketItems.versionId, waves.basketVersionId),
          eq(basketItems.skuId, taskRows.skuId),
        ),
      )
      .leftJoin(
        basketItemCommercials,
        eq(basketItemCommercials.basketItemId, basketItems.id),
      )
      .leftJoin(promoTypes, eq(promoTypes.id, taskRows.promoTypeId))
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
      .where(
        and(
          eq(tasks.waveId, waveId),
          skuId === undefined ? undefined : eq(taskRows.skuId, skuId),
        ),
      );
    return rows.map(
      ({
        indexRule,
        paidQty,
        freeQty,
        basketPrice,
        zonalPrice,
        anchorPrice,
        salesQty,
        ...row
      }) => ({
        ...row,
        promo: indexRule === null ? null : { indexRule, paidQty, freeQty },
        ourPrice: zonalPrice ?? anchorPrice ?? basketPrice ?? null,
        salesQty: salesQty ?? 0,
      }),
    );
  }
}

/** Официальный PI — только утверждённые маркеты (Q-41); черновик — все. */
export function isOfficial(row: PiSourceRow): boolean {
  return row.marketStatus === MarketStatus.Approved;
}
