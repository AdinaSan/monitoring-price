import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, ilike, isNull, or, type SQL } from 'drizzle-orm';
import { BasketVersionStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  basketItems,
  basketVersions,
  baskets,
  ourStorePrices,
  skus,
} from '../../database/schema';
import { likePattern } from '../locations/shared/location-errors';

const GAP_COLUMNS = {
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
  ourPromoUntil: basketItems.ourPromoUntil,
};

export type OurStorePriceGapRow = Awaited<
  ReturnType<OurStorePriceGapsRepository['select']>
>[number];

export interface PriceGapFilter {
  ourStoreId: string;
  basketId?: string;
  activeOnly: boolean;
  search?: string;
  limit: number;
  offset: number;
}

/** Позиции корзин без цены нашего магазина (левое соединение с `our_store_prices`). Архивные корзины пропускаются. */
@Injectable()
export class OurStorePriceGapsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(filter: PriceGapFilter) {
    const where = and(
      isNull(ourStorePrices.id),
      isNull(baskets.archivedAt),
      filter.basketId === undefined
        ? undefined
        : eq(baskets.id, filter.basketId),
      filter.activeOnly
        ? eq(basketVersions.status, BasketVersionStatus.Active)
        : undefined,
      filter.search === undefined ? undefined : this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.select(filter.ourStoreId, where)
        .limit(filter.limit)
        .offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(basketItems)
        .innerJoin(basketVersions, eq(basketVersions.id, basketItems.versionId))
        .innerJoin(baskets, eq(baskets.id, basketVersions.basketId))
        .innerJoin(skus, eq(skus.id, basketItems.skuId))
        .leftJoin(ourStorePrices, this.priceJoin(filter.ourStoreId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  private priceJoin(ourStoreId: string): SQL | undefined {
    return and(
      eq(ourStorePrices.basketItemId, basketItems.id),
      eq(ourStorePrices.ourStoreId, ourStoreId),
    );
  }

  private search(search: string): SQL | undefined {
    const pattern = likePattern(search);
    return or(ilike(skus.code, pattern), ilike(skus.name, pattern));
  }

  private select(ourStoreId: string, condition: SQL | undefined) {
    return this.db
      .select(GAP_COLUMNS)
      .from(basketItems)
      .innerJoin(basketVersions, eq(basketVersions.id, basketItems.versionId))
      .innerJoin(baskets, eq(baskets.id, basketVersions.basketId))
      .innerJoin(skus, eq(skus.id, basketItems.skuId))
      .leftJoin(ourStorePrices, this.priceJoin(ourStoreId))
      .where(condition)
      .orderBy(
        asc(baskets.code),
        asc(basketVersions.version),
        asc(basketItems.sortOrder),
        asc(skus.code),
      );
  }
}
