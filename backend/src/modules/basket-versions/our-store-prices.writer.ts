import { Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import type { DbExecutor } from '../../database/database.types';
import { basketItems, ourStorePrices } from '../../database/schema';

/** Цена магазина Korzinka для SKU версии (из файла корзины или файла региона). */
export interface StorePriceEntry {
  readonly skuId: string;
  readonly ourStoreId: string;
  readonly price: number;
  readonly regularPrice: number | null;
}

/** Цен в одном INSERT. */
const CHUNK_SIZE = 500;

/**
 * Запись цен магазинов Korzinka в версию корзины (BE-2.17): строка версии находится по SKU,
 * существующая цена магазина заменяется. SKU, которого нет в версии, пропускается.
 * Возвращает число записанных цен.
 */
@Injectable()
export class OurStorePricesWriter {
  async upsert(
    tx: DbExecutor,
    versionId: string,
    entries: readonly StorePriceEntry[],
    actor: { actorId: string; now: Date },
  ): Promise<number> {
    const { actorId, now } = actor;
    if (entries.length === 0) return 0;
    const items = await tx
      .select({ id: basketItems.id, skuId: basketItems.skuId })
      .from(basketItems)
      .where(eq(basketItems.versionId, versionId));
    const itemBySku = new Map(items.map((item) => [item.skuId, item.id]));
    const values = entries.flatMap((entry) => {
      const basketItemId = itemBySku.get(entry.skuId);
      return basketItemId === undefined
        ? []
        : [
            {
              basketItemId,
              ourStoreId: entry.ourStoreId,
              price: entry.price,
              regularPrice: entry.regularPrice,
              updatedBy: actorId,
              updatedAt: now,
            },
          ];
    });
    for (let start = 0; start < values.length; start += CHUNK_SIZE) {
      await tx
        .insert(ourStorePrices)
        .values(values.slice(start, start + CHUNK_SIZE))
        .onConflictDoUpdate({
          target: [ourStorePrices.basketItemId, ourStorePrices.ourStoreId],
          set: {
            price: sql`excluded.price`,
            regularPrice: sql`excluded.regular_price`,
            updatedBy: actorId,
            updatedAt: now,
          },
        });
    }
    return values.length;
  }
}
