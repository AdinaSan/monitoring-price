import { Injectable } from '@nestjs/common';
import { and, eq, max } from 'drizzle-orm';
import { BasketVersionStatus } from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import {
  basketItemCommercials,
  basketItems,
  basketSkus,
  basketVersions,
  ourStorePrices,
} from '../../database/schema';
import type { Composition } from './domain/composition';

/** Строк в одном INSERT. */
const CHUNK_SIZE = 500;

function chunks<T>(items: readonly T[]): T[][] {
  const result: T[][] = [];
  for (let start = 0; start < items.length; start += CHUNK_SIZE) {
    result.push(items.slice(start, start + CHUNK_SIZE));
  }
  return result;
}

export interface NewCompositionVersion {
  basketId: string;
  composition: Composition;
  /** Местная дата «действует с», `YYYY-MM-DD`. */
  validFrom: string;
  /** null — версию собрала система (планировщик перед сбором). */
  actorId: string | null;
  now: Date;
}

/**
 * Запись версии корзины, собранной из справочника (Q-61): прежняя активная версия становится
 * `superseded`, новая — активной сразу. Идущие сборы хранят ссылку на свою версию и не меняются.
 */
@Injectable()
export class CompositionWriter {
  /** Заменяет список SKU, выбранных в корзину вручную; порядок — как в `skuIds`. */
  async replaceSkus(
    tx: DbExecutor,
    basketId: string,
    skuIds: readonly string[],
    now: Date,
  ): Promise<void> {
    await tx.delete(basketSkus).where(eq(basketSkus.basketId, basketId));
    let offset = 0;
    for (const chunk of chunks(skuIds)) {
      const base = offset;
      await tx.insert(basketSkus).values(
        chunk.map((skuId, index) => ({
          basketId,
          skuId,
          // Миллисекунды задают порядок выбора.
          createdAt: new Date(now.getTime() + base + index),
        })),
      );
      offset += chunk.length;
    }
  }

  async activate(
    tx: DbExecutor,
    input: NewCompositionVersion,
  ): Promise<string> {
    const { basketId, composition, actorId, now } = input;
    await tx
      .update(basketVersions)
      .set({ status: BasketVersionStatus.Superseded, updatedBy: actorId })
      .where(
        and(
          eq(basketVersions.basketId, basketId),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      );
    const [last] = await tx
      .select({ value: max(basketVersions.version) })
      .from(basketVersions)
      .where(eq(basketVersions.basketId, basketId));
    const [version] = await tx
      .insert(basketVersions)
      .values({
        basketId,
        version: (last?.value ?? 0) + 1,
        status: BasketVersionStatus.Active,
        validFrom: input.validFrom,
        createdBy: actorId,
        updatedBy: actorId,
        activatedAt: now,
        activatedBy: actorId,
      })
      .returning({ id: basketVersions.id });
    if (version === undefined) {
      throw new Error('Basket version insert returned no row');
    }
    const itemIdBySku = new Map<string, string>();
    let sortOrder = 0;
    for (const chunk of chunks(composition.items)) {
      const base = sortOrder;
      const inserted = await tx
        .insert(basketItems)
        .values(
          chunk.map((item, index) => ({
            versionId: version.id,
            skuId: item.skuId,
            ourPrice: item.ourPrice,
            ourRegularPrice: item.ourRegularPrice,
            ourPromoUntil: item.ourPromoUntil,
            sortOrder: base + index,
            updatedBy: actorId,
          })),
        )
        .returning({ id: basketItems.id, skuId: basketItems.skuId });
      for (const row of inserted) itemIdBySku.set(row.skuId, row.id);
      await tx.insert(basketItemCommercials).values(
        chunk.flatMap((item) => {
          const basketItemId = itemIdBySku.get(item.skuId);
          return basketItemId === undefined
            ? []
            : [
                {
                  basketItemId,
                  salesQty: item.salesQty,
                  purchasePrice: item.purchasePrice,
                },
              ];
        }),
      );
      sortOrder += chunk.length;
    }
    const prices = composition.storePrices.flatMap((price) => {
      const basketItemId = itemIdBySku.get(price.skuId);
      return basketItemId === undefined
        ? []
        : [
            {
              basketItemId,
              ourStoreId: price.ourStoreId,
              price: price.price,
              regularPrice: price.regularPrice,
              updatedBy: actorId,
            },
          ];
    });
    for (const chunk of chunks(prices)) {
      await tx.insert(ourStorePrices).values(chunk);
    }
    return version.id;
  }
}
