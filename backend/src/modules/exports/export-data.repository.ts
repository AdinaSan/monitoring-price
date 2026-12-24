import { Inject, Injectable } from '@nestjs/common';
import { asc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  basketItemCommercials,
  basketItems,
  baskets,
  categories,
  chains,
  promoTypes,
  regions,
  skus,
  stores,
  taskRows,
  tasks,
  waves,
} from '../../database/schema';
import type { BasketSku } from './domain/assemble';

/** Волна (сбор) выгрузки: корзина, дата старта и неделя для названия файла. */
export interface ExportWave {
  id: string;
  basketCode: string;
  isoYear: number;
  number: number;
  startsAt: Date;
  versionId: string;
}

/** Строка сбора: то, что идёт в «Комментарий» основного листа и в «Детали». */
export interface RowNoteRecord {
  rowId: string;
  storeName: string;
  comment: string | null;
  promoName: string | null;
  promoUntil: string | null;
  analogBrand: string | null;
  analogDescription: string | null;
  bazaarMin: number | null;
  bazaarMax: number | null;
}

/** Данные выгрузки, которых нет в строках PI (BE-5.10). */
@Injectable()
export class ExportDataRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async wave(waveId: string): Promise<ExportWave | undefined> {
    const [wave] = await this.db
      .select({
        id: waves.id,
        basketCode: baskets.code,
        isoYear: waves.isoYear,
        number: waves.number,
        startsAt: waves.startsAt,
        versionId: waves.basketVersionId,
      })
      .from(waves)
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .where(eq(waves.id, waveId));
    return wave;
  }

  /** Товары версии корзины волны в порядке файла корзины. */
  async basketSkus(versionId: string): Promise<BasketSku[]> {
    const rows = await this.db
      .select({
        skuId: skus.id,
        km: skus.kmNumber,
        code: skus.code,
        name: skus.name,
        brand: skus.brand,
        category: categories.nameRu,
        spec: skus.spec,
        basketPrice: basketItems.ourPrice,
        ourRegularPrice: basketItems.ourRegularPrice,
        promoUntil: basketItems.ourPromoUntil,
        salesQty: basketItemCommercials.salesQty,
        purchasePrice: basketItemCommercials.purchasePrice,
      })
      .from(basketItems)
      .innerJoin(skus, eq(skus.id, basketItems.skuId))
      .leftJoin(categories, eq(categories.id, skus.categoryId))
      .leftJoin(
        basketItemCommercials,
        eq(basketItemCommercials.basketItemId, basketItems.id),
      )
      .where(eq(basketItems.versionId, versionId))
      .orderBy(asc(basketItems.sortOrder));
    return rows.map((row) => ({ ...row, salesQty: row.salesQty ?? 0 }));
  }

  async rowNotes(waveId: string): Promise<RowNoteRecord[]> {
    return this.db
      .select({
        rowId: taskRows.id,
        storeName: stores.name,
        comment: taskRows.comment,
        promoName: promoTypes.nameRu,
        promoUntil: taskRows.promoUntil,
        analogBrand: taskRows.analogBrand,
        analogDescription: taskRows.analogDescription,
        bazaarMin: taskRows.bazaarMinPrice,
        bazaarMax: taskRows.bazaarMaxPrice,
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(stores, eq(stores.id, taskRows.storeId))
      .leftJoin(promoTypes, eq(promoTypes.id, taskRows.promoTypeId))
      .where(eq(tasks.waveId, waveId));
  }

  async chainNames(chainIds: readonly string[]): Promise<Map<string, string>> {
    if (chainIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: chains.id, name: chains.name })
      .from(chains)
      .where(inArray(chains.id, [...chainIds]));
    return new Map(rows.map((row) => [row.id, row.name]));
  }

  async regionNames(
    regionIds: readonly string[],
  ): Promise<Map<string, string>> {
    if (regionIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: regions.id, name: regions.nameRu })
      .from(regions)
      .where(inArray(regions.id, [...regionIds]));
    return new Map(rows.map((row) => [row.id, row.name]));
  }
}
