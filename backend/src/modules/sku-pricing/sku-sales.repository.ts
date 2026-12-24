import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  ilike,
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
import { skuSales, skus } from '../../database/schema';
import type { SkuSetFilter } from '../skus/dto/sku-requests.dto';
import { skuSetCondition } from '../skus/sku-set.condition';
import { SKU_PRICING_CHUNK_SIZE } from './sku-pricing.constants';
import type { SalesEntry, SalesValues, WriteStamp } from './sku-pricing.types';

const SALES_COLUMNS = {
  skuId: skus.id,
  skuCode: skus.code,
  skuName: skus.name,
  sets: skus.sets,
  archivedAt: skus.archivedAt,
  salesQty: skuSales.salesQty,
  purchasePrice: skuSales.purchasePrice,
  periodFrom: skuSales.periodFrom,
  periodTo: skuSales.periodTo,
  updatedAt: skuSales.updatedAt,
};

export type SkuSalesRow = Awaited<
  ReturnType<SkuSalesRepository['select']>
>[number];

export interface SkuSalesFilter {
  /** `true` — SKU с продажами, `false` — без них. */
  hasSales: boolean;
  set?: SkuSetFilter;
  search?: string;
  limit: number;
  offset: number;
}

/** Продажи и закуп SKU по сети (`sku_sales`, Q-61): одни на все корзины. */
@Injectable()
export class SkuSalesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async list(filter: SkuSalesFilter) {
    const where = and(
      isNull(skus.archivedAt),
      filter.hasSales ? isNotNull(skuSales.skuId) : isNull(skuSales.skuId),
      filter.set === undefined ? undefined : skuSetCondition(filter.set),
      filter.search === undefined ? undefined : this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.select(where).limit(filter.limit).offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(skus)
        .leftJoin(skuSales, eq(skuSales.skuId, skus.id))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(skuId: string, executor?: DbExecutor) {
    const [row] = await this.select(eq(skus.id, skuId), executor);
    return row;
  }

  /** Все продажи — для сравнения с файлом (одна строка на SKU, до размера справочника). */
  stored(executor: DbExecutor = this.db): Promise<SalesEntry[]> {
    return executor
      .select({
        skuId: skuSales.skuId,
        salesQty: skuSales.salesQty,
        purchasePrice: skuSales.purchasePrice,
        periodFrom: skuSales.periodFrom,
        periodTo: skuSales.periodTo,
      })
      .from(skuSales);
  }

  async upsert(
    tx: DbExecutor,
    entries: readonly SalesEntry[],
    { actorId, now }: WriteStamp,
  ): Promise<void> {
    for (
      let start = 0;
      start < entries.length;
      start += SKU_PRICING_CHUNK_SIZE
    ) {
      await tx
        .insert(skuSales)
        .values(
          entries
            .slice(start, start + SKU_PRICING_CHUNK_SIZE)
            .map((entry) => ({ ...entry, updatedBy: actorId, updatedAt: now })),
        )
        .onConflictDoUpdate({
          target: skuSales.skuId,
          set: {
            salesQty: sql`excluded.sales_qty`,
            purchasePrice: sql`excluded.purchase_price`,
            periodFrom: sql`excluded.period_from`,
            periodTo: sql`excluded.period_to`,
            updatedBy: actorId,
            updatedAt: now,
          },
        });
    }
  }

  async delete(
    skuId: string,
    executor: DbExecutor,
  ): Promise<SalesValues | undefined> {
    const [row] = await executor
      .delete(skuSales)
      .where(eq(skuSales.skuId, skuId))
      .returning({
        salesQty: skuSales.salesQty,
        purchasePrice: skuSales.purchasePrice,
        periodFrom: skuSales.periodFrom,
        periodTo: skuSales.periodTo,
      });
    return row;
  }

  async totals(): Promise<{ count: number; updatedAt: Date | null }> {
    const [row] = await this.db
      .select({ count: count(), updatedAt: max(skuSales.updatedAt) })
      .from(skuSales);
    return row ?? { count: 0, updatedAt: null };
  }

  private search(text: string): SQL | undefined {
    const pattern = containsPattern(text);
    return or(ilike(skus.code, pattern), ilike(skus.name, pattern));
  }

  private select(condition: SQL | undefined, executor: DbExecutor = this.db) {
    return executor
      .select(SALES_COLUMNS)
      .from(skus)
      .leftJoin(skuSales, eq(skuSales.skuId, skus.id))
      .where(condition)
      .orderBy(asc(skus.name), asc(skus.id));
  }
}
