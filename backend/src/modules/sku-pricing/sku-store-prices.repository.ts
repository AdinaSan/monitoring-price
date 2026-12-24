import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  max,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { containsPattern } from '../../common/utils/like-pattern';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { ourStores, skuStorePrices, skus } from '../../database/schema';
import type { SkuSetFilter } from '../skus/dto/sku-requests.dto';
import { skuSetCondition } from '../skus/sku-set.condition';
import { SKU_PRICING_CHUNK_SIZE } from './sku-pricing.constants';
import type {
  StorePriceEntry,
  StorePriceValues,
  WriteStamp,
} from './sku-pricing.types';

const PRICE_COLUMNS = {
  skuId: skus.id,
  skuCode: skus.code,
  skuName: skus.name,
  sets: skus.sets,
  price: skuStorePrices.price,
  regularPrice: skuStorePrices.regularPrice,
  promoUntil: skuStorePrices.promoUntil,
  updatedAt: skuStorePrices.updatedAt,
};

export type SkuStorePriceRow = Awaited<
  ReturnType<SkuStorePricesRepository['select']>
>[number];

export interface SkuStorePriceFilter {
  ourStoreId: string;
  /** `true` — SKU с ценой, `false` — SKU без цены в этом магазине. */
  hasPrice: boolean;
  set?: SkuSetFilter;
  search?: string;
  limit: number;
  offset: number;
}

/** Цены SKU в наших магазинах (`sku_store_prices`, Q-61): одни на все корзины. */
@Injectable()
export class SkuStorePricesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async list(filter: SkuStorePriceFilter) {
    const where = and(
      isNull(skus.archivedAt),
      filter.hasPrice
        ? isNotNull(skuStorePrices.price)
        : isNull(skuStorePrices.price),
      filter.set === undefined ? undefined : skuSetCondition(filter.set),
      filter.search === undefined ? undefined : this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.select(filter.ourStoreId, where)
        .limit(filter.limit)
        .offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(skus)
        .leftJoin(skuStorePrices, this.priceJoin(filter.ourStoreId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(ourStoreId: string, skuId: string, executor?: DbExecutor) {
    const [row] = await this.select(ourStoreId, eq(skus.id, skuId), executor);
    return row;
  }

  /** Все цены перечисленных магазинов — для сравнения с файлом. */
  storedInStores(
    ourStoreIds: readonly string[],
    executor: DbExecutor = this.db,
  ): Promise<StorePriceEntry[]> {
    return ourStoreIds.length === 0
      ? Promise.resolve([])
      : executor
          .select({
            ourStoreId: skuStorePrices.ourStoreId,
            skuId: skuStorePrices.skuId,
            price: skuStorePrices.price,
            regularPrice: skuStorePrices.regularPrice,
            promoUntil: skuStorePrices.promoUntil,
          })
          .from(skuStorePrices)
          .where(inArray(skuStorePrices.ourStoreId, [...ourStoreIds]));
  }

  async upsert(
    tx: DbExecutor,
    entries: readonly StorePriceEntry[],
    { actorId, now }: WriteStamp,
  ): Promise<void> {
    for (
      let start = 0;
      start < entries.length;
      start += SKU_PRICING_CHUNK_SIZE
    ) {
      await tx
        .insert(skuStorePrices)
        .values(
          entries
            .slice(start, start + SKU_PRICING_CHUNK_SIZE)
            .map((entry) => ({ ...entry, updatedBy: actorId, updatedAt: now })),
        )
        .onConflictDoUpdate({
          target: [skuStorePrices.ourStoreId, skuStorePrices.skuId],
          set: {
            price: sql`excluded.price`,
            regularPrice: sql`excluded.regular_price`,
            promoUntil: sql`excluded.promo_until`,
            updatedBy: actorId,
            updatedAt: now,
          },
        });
    }
  }

  async delete(
    ourStoreId: string,
    skuId: string,
    executor: DbExecutor,
  ): Promise<StorePriceValues | undefined> {
    const [row] = await executor
      .delete(skuStorePrices)
      .where(
        and(
          eq(skuStorePrices.ourStoreId, ourStoreId),
          eq(skuStorePrices.skuId, skuId),
        ),
      )
      .returning({
        price: skuStorePrices.price,
        regularPrice: skuStorePrices.regularPrice,
        promoUntil: skuStorePrices.promoUntil,
      });
    return row;
  }

  /** Наши магазины с архивными — чтобы сказать «в архиве», а не «нет такого». */
  allStores(executor: DbExecutor = this.db) {
    return executor
      .select({
        id: ourStores.id,
        code: ourStores.code,
        name: ourStores.name,
        archivedAt: ourStores.archivedAt,
      })
      .from(ourStores)
      .orderBy(asc(ourStores.code));
  }

  async totals(): Promise<{ count: number; updatedAt: Date | null }> {
    const [row] = await this.db
      .select({ count: count(), updatedAt: max(skuStorePrices.updatedAt) })
      .from(skuStorePrices);
    return row ?? { count: 0, updatedAt: null };
  }

  private priceJoin(ourStoreId: string): SQL | undefined {
    return and(
      eq(skuStorePrices.skuId, skus.id),
      eq(skuStorePrices.ourStoreId, ourStoreId),
    );
  }

  private search(text: string): SQL | undefined {
    const pattern = containsPattern(text);
    return or(ilike(skus.code, pattern), ilike(skus.name, pattern));
  }

  private select(
    ourStoreId: string,
    condition: SQL | undefined,
    executor: DbExecutor = this.db,
  ) {
    return executor
      .select(PRICE_COLUMNS)
      .from(skus)
      .leftJoin(skuStorePrices, this.priceJoin(ourStoreId))
      .where(condition)
      .orderBy(asc(skus.name), asc(skus.id));
  }
}
