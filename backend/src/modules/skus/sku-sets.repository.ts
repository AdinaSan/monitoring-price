import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  arrayContains,
  count,
  eq,
  isNull,
  type SQL,
  sql,
} from 'drizzle-orm';
import type { SkuSet } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  ourStores,
  skuSales,
  skuStorePrices,
  skus,
} from '../../database/schema';
import { WITH_ANY_SET, WITHOUT_SET } from './sku-set.condition';

/** Есть цена хотя бы в одном действующем магазине Korzinka. */
const HAS_PRICE = sql`exists (select 1 from ${skuStorePrices} inner join ${ourStores} on ${ourStores.id} = ${skuStorePrices.ourStoreId} where ${skuStorePrices.skuId} = ${skus.id} and ${ourStores.archivedAt} is null)`;

export interface SkuReadiness {
  total: number;
  withoutPrice: number;
  withoutSales: number;
}

/** Сводка по наборам: действующие SKU, без цены и без продаж. */
@Injectable()
export class SkuSetsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  readinessOfSet(set: SkuSet): Promise<SkuReadiness> {
    return this.readiness(arrayContains(skus.sets, [set]));
  }

  /** SKU хотя бы в одном наборе: каждый считается один раз. */
  readinessOfAnySet(): Promise<SkuReadiness> {
    return this.readiness(WITH_ANY_SET);
  }

  async countWithoutSet(): Promise<number> {
    return (await this.readiness(WITHOUT_SET)).total;
  }

  private async readiness(condition: SQL): Promise<SkuReadiness> {
    const [row] = await this.db
      .select({
        total: count(),
        withoutPrice: sql<number>`(count(*) filter (where not ${HAS_PRICE}))::int`,
        withoutSales: sql<number>`(count(*) filter (where ${skuSales.skuId} is null))::int`,
      })
      .from(skus)
      .leftJoin(skuSales, eq(skuSales.skuId, skus.id))
      .where(and(isNull(skus.archivedAt), condition));
    return row ?? { total: 0, withoutPrice: 0, withoutSales: 0 };
  }
}
