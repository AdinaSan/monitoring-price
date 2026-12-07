import { Inject, Injectable } from '@nestjs/common';
import { and, eq, max, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { BasketVersionStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { insertSelect } from '../../database/insert-select';
import {
  basketItemCommercials,
  basketItems,
  basketVersions,
  baskets,
  ourStorePrices,
} from '../../database/schema';
import type { ComparableItem } from './comparison/version-comparison';
import type { VersionRow } from './basket-versions.repository';

/** Строк в одном INSERT состава версии. */
const ITEMS_CHUNK_SIZE = 500;

const previousItems = alias(basketItems, 'previous_items');

export interface NewVersion {
  readonly basketId: string;
  readonly version: number;
  readonly validFrom: string;
  readonly salesPeriodFrom: string | null;
  readonly salesPeriodTo: string | null;
  readonly actorId: string;
  readonly activatedAt: Date;
}

/** Запись версии корзины в транзакции применения загрузки (BE-2.05). */
@Injectable()
export class BasketVersionWriterRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Корзина с блокировкой: версии одной корзины создаются по очереди. */
  async lockBasket(
    tx: DbExecutor,
    basketId: string,
  ): Promise<{ archivedAt: Date | null } | undefined> {
    const [row] = await tx
      .select({ archivedAt: baskets.archivedAt })
      .from(baskets)
      .where(eq(baskets.id, basketId))
      .for('update');
    return row;
  }

  async nextVersionNumber(tx: DbExecutor, basketId: string): Promise<number> {
    const [row] = await tx
      .select({ value: max(basketVersions.version) })
      .from(basketVersions)
      .where(eq(basketVersions.basketId, basketId));
    return (row?.value ?? 0) + 1;
  }

  /** Активная версия → `superseded` (до вставки новой: одна активная на корзину). */
  async supersedeActive(
    tx: DbExecutor,
    basketId: string,
    actorId: string,
  ): Promise<VersionRow | undefined> {
    const [row] = await tx
      .update(basketVersions)
      .set({ status: BasketVersionStatus.Superseded, updatedBy: actorId })
      .where(
        and(
          eq(basketVersions.basketId, basketId),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      )
      .returning();
    return row;
  }

  async insertActive(tx: DbExecutor, values: NewVersion): Promise<VersionRow> {
    const [row] = await tx
      .insert(basketVersions)
      .values({
        basketId: values.basketId,
        version: values.version,
        status: BasketVersionStatus.Active,
        validFrom: values.validFrom,
        salesPeriodFrom: values.salesPeriodFrom,
        salesPeriodTo: values.salesPeriodTo,
        createdBy: values.actorId,
        updatedBy: values.actorId,
        activatedAt: values.activatedAt,
        activatedBy: values.actorId,
      })
      .returning();
    if (row === undefined) {
      throw new Error('Basket version insert returned no row');
    }
    return row;
  }

  /** Состав в порядке файла; объём и закуп — в секретную таблицу 1:1. */
  async insertItems(
    tx: DbExecutor,
    versionId: string,
    items: readonly ComparableItem[],
    actorId: string,
  ): Promise<void> {
    for (let start = 0; start < items.length; start += ITEMS_CHUNK_SIZE) {
      const chunk = items.slice(start, start + ITEMS_CHUNK_SIZE);
      const inserted = await tx
        .insert(basketItems)
        .values(
          chunk.map((item, index) => ({
            versionId,
            skuId: item.sku_id,
            ourPrice: item.our_price,
            ourRegularPrice: item.our_regular_price,
            ourPromoUntil: item.our_promo_until,
            sortOrder: start + index,
            updatedBy: actorId,
          })),
        )
        .returning({ id: basketItems.id, skuId: basketItems.skuId });
      const idBySku = new Map(inserted.map((row) => [row.skuId, row.id]));
      await tx.insert(basketItemCommercials).values(
        chunk.flatMap((item) => {
          const basketItemId = idBySku.get(item.sku_id);
          return basketItemId === undefined
            ? []
            : [
                {
                  basketItemId,
                  salesQty: item.sales_volume,
                  purchasePrice: item.purchase_price,
                },
              ];
        }),
      );
    }
  }

  /**
   * Цены наших магазинов (First Price, BE-2.13) переходят в новую версию для тех же SKU:
   * они ведутся отдельно от файла и иначе пропали бы с новой версией.
   */
  async copyOurStorePrices(
    tx: DbExecutor,
    fromVersionId: string,
    toVersionId: string,
    actorId: string,
  ): Promise<void> {
    const source = tx
      .select({
        basketItemId: basketItems.id,
        ourStoreId: ourStorePrices.ourStoreId,
        price: ourStorePrices.price,
        regularPrice: ourStorePrices.regularPrice,
        updatedBy: sql`${actorId}::uuid`,
      })
      .from(ourStorePrices)
      .innerJoin(
        previousItems,
        eq(previousItems.id, ourStorePrices.basketItemId),
      )
      .innerJoin(
        basketItems,
        and(
          eq(basketItems.skuId, previousItems.skuId),
          eq(basketItems.versionId, toVersionId),
        ),
      )
      .where(eq(previousItems.versionId, fromVersionId));
    await tx.execute(
      insertSelect(
        ourStorePrices,
        [
          ourStorePrices.basketItemId,
          ourStorePrices.ourStoreId,
          ourStorePrices.price,
          ourStorePrices.regularPrice,
          ourStorePrices.updatedBy,
        ],
        source,
      ),
    );
  }
}
