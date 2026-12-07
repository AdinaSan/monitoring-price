import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, ilike, inArray, or, type SQL } from 'drizzle-orm';
import { BasketVersionStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  basketItems,
  basketVersions,
  baskets,
  ourStorePrices,
  skus,
} from '../../database/schema';
import { likePattern } from '../locations/shared/location-errors';

const PRICE_COLUMNS = {
  basketItemId: basketItems.id,
  skuId: skus.id,
  skuCode: skus.code,
  skuName: skus.name,
  basketId: baskets.id,
  basketCode: baskets.code,
  basketName: baskets.name,
  versionId: basketVersions.id,
  version: basketVersions.version,
  versionStatus: basketVersions.status,
  price: ourStorePrices.price,
  regularPrice: ourStorePrices.regularPrice,
  ourPromoUntil: basketItems.ourPromoUntil,
  updatedAt: ourStorePrices.updatedAt,
};

export type OurStorePriceRow = Awaited<
  ReturnType<OurStorePricesRepository['select']>
>[number];

export interface PriceListFilter {
  ourStoreId: string;
  basketId?: string;
  activeOnly: boolean;
  search?: string;
  limit: number;
  offset: number;
}

export interface PriceValues {
  price: number;
  regularPrice: number | null;
}

export interface StoredPrice extends PriceValues {
  id: string;
  basketItemId: string;
}

/** Цены нашего магазина по позициям корзин (`our_store_prices`, BE-2.13). Корзины — только чтение. */
@Injectable()
export class OurStorePricesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(filter: PriceListFilter) {
    const where = and(
      eq(ourStorePrices.ourStoreId, filter.ourStoreId),
      filter.basketId === undefined
        ? undefined
        : eq(baskets.id, filter.basketId),
      filter.activeOnly
        ? eq(basketVersions.status, BasketVersionStatus.Active)
        : undefined,
      filter.search === undefined ? undefined : this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.select(where).limit(filter.limit).offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(ourStorePrices)
        .innerJoin(basketItems, eq(basketItems.id, ourStorePrices.basketItemId))
        .innerJoin(basketVersions, eq(basketVersions.id, basketItems.versionId))
        .innerJoin(baskets, eq(baskets.id, basketVersions.basketId))
        .innerJoin(skus, eq(skus.id, basketItems.skuId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  findByItems(ourStoreId: string, basketItemIds: readonly string[]) {
    return this.select(
      and(
        eq(ourStorePrices.ourStoreId, ourStoreId),
        inArray(ourStorePrices.basketItemId, [...basketItemIds]),
      ),
    );
  }

  async existingItemIds(
    basketItemIds: readonly string[],
  ): Promise<Set<string>> {
    const rows = await this.db
      .select({ id: basketItems.id })
      .from(basketItems)
      .where(inArray(basketItems.id, [...basketItemIds]));
    return new Set(rows.map((row) => row.id));
  }

  /** Строка цены (id, значения) для сравнения и аудита. */
  stored(
    ourStoreId: string,
    basketItemIds: readonly string[],
    executor: DbExecutor,
  ): Promise<StoredPrice[]> {
    return executor
      .select({
        id: ourStorePrices.id,
        basketItemId: ourStorePrices.basketItemId,
        price: ourStorePrices.price,
        regularPrice: ourStorePrices.regularPrice,
      })
      .from(ourStorePrices)
      .where(
        and(
          eq(ourStorePrices.ourStoreId, ourStoreId),
          inArray(ourStorePrices.basketItemId, [...basketItemIds]),
        ),
      );
  }

  async upsert(
    ourStoreId: string,
    basketItemId: string,
    values: PriceValues,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<string> {
    const [row] = await executor
      .insert(ourStorePrices)
      .values({ ourStoreId, basketItemId, ...values, updatedBy })
      .onConflictDoUpdate({
        target: [ourStorePrices.basketItemId, ourStorePrices.ourStoreId],
        set: { ...values, updatedBy },
      })
      .returning({ id: ourStorePrices.id });
    if (!row) {
      throw new Error('Our store price upsert returned no row');
    }
    return row.id;
  }

  async delete(
    ourStoreId: string,
    basketItemId: string,
    executor: DbExecutor,
  ): Promise<StoredPrice | undefined> {
    const [row] = await executor
      .delete(ourStorePrices)
      .where(
        and(
          eq(ourStorePrices.ourStoreId, ourStoreId),
          eq(ourStorePrices.basketItemId, basketItemId),
        ),
      )
      .returning({
        id: ourStorePrices.id,
        basketItemId: ourStorePrices.basketItemId,
        price: ourStorePrices.price,
        regularPrice: ourStorePrices.regularPrice,
      });
    return row;
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private search(search: string): SQL | undefined {
    const pattern = likePattern(search);
    return or(ilike(skus.code, pattern), ilike(skus.name, pattern));
  }

  private select(condition: SQL | undefined) {
    return this.db
      .select(PRICE_COLUMNS)
      .from(ourStorePrices)
      .innerJoin(basketItems, eq(basketItems.id, ourStorePrices.basketItemId))
      .innerJoin(basketVersions, eq(basketVersions.id, basketItems.versionId))
      .innerJoin(baskets, eq(baskets.id, basketVersions.basketId))
      .innerJoin(skus, eq(skus.id, basketItems.skuId))
      .where(condition)
      .orderBy(
        asc(baskets.code),
        asc(basketVersions.version),
        asc(basketItems.sortOrder),
        asc(skus.code),
      );
  }
}
