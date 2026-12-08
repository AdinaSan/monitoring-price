import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  baskets,
  chains,
  historyWaveRows,
  historyWaves,
  regions,
  skus,
  waves,
} from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import type { HistorySourceRow } from './domain/history-pi-rows';

export type HistoryWaveRecord = typeof historyWaves.$inferSelect;
export type NewHistoryWave = typeof historyWaves.$inferInsert;
export type NewHistoryRow = typeof historyWaveRows.$inferInsert;

/** Неделя корзины: ISO-год и номер. */
export interface BasketWeek {
  basketId: string;
  isoYear: number;
  number: number;
}

/** Фильтр списка прошлых волн. */
export interface HistoryWaveFilter {
  basketId?: string;
  regionId?: string;
}

/**
 * Прошлые волны из Excel (BE-11.04): запись при применении загрузки, строки для PI и трендов,
 * список и удаление. Видимость — по регионам пользователя.
 */
@Injectable()
export class HistoryWavesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async find(id: string): Promise<HistoryWaveRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(historyWaves)
      .where(eq(historyWaves.id, id));
    return row;
  }

  /** Прошлые волны корзины в зоне видимости, новые сверху. */
  list(
    filter: HistoryWaveFilter,
    scope: RegionScope,
  ): Promise<HistoryWaveRecord[]> {
    return this.db
      .select()
      .from(historyWaves)
      .where(this.where(filter, scope))
      .orderBy(desc(historyWaves.startsAt), asc(historyWaves.id));
  }

  /** Прошлая волна этой корзины, региона и недели уже есть. */
  async historyTaken(
    week: BasketWeek & { regionId: string },
    executor: DbExecutor = this.db,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ id: historyWaves.id })
      .from(historyWaves)
      .where(
        and(
          eq(historyWaves.basketId, week.basketId),
          eq(historyWaves.regionId, week.regionId),
          eq(historyWaves.isoYear, week.isoYear),
          eq(historyWaves.number, week.number),
        ),
      );
    return row !== undefined;
  }

  /** У корзины на этой неделе есть собранная волна. */
  async collectedTaken(
    week: BasketWeek,
    executor: DbExecutor = this.db,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ id: waves.id })
      .from(waves)
      .where(
        and(
          eq(waves.basketId, week.basketId),
          eq(waves.isoYear, week.isoYear),
          eq(waves.number, week.number),
        ),
      );
    return row !== undefined;
  }

  async basketExists(basketId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: baskets.id })
      .from(baskets)
      .where(eq(baskets.id, basketId));
    return row !== undefined;
  }

  async regionExists(regionId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: regions.id })
      .from(regions)
      .where(eq(regions.id, regionId));
    return row !== undefined;
  }

  /** Сети справочника (с архивными: в прошлой волне сеть могла быть активной). */
  chains(): Promise<{ id: string; name: string }[]> {
    return this.db
      .select({ id: chains.id, name: chains.name })
      .from(chains)
      .orderBy(asc(chains.archivedAt), asc(chains.name));
  }

  /** Действующие сети по названию — колонки конкурентов в шаблоне прошлой волны. */
  activeChains() {
    return this.db
      .select({ name: chains.name, kind: chains.kind })
      .from(chains)
      .where(isNull(chains.archivedAt))
      .orderBy(asc(chains.name));
  }

  /** SKU по коду SAP (архивные тоже). */
  async skuIds(codes: readonly string[]): Promise<Map<string, string>> {
    if (codes.length === 0) return new Map();
    const rows = await this.db
      .select({ id: skus.id, code: skus.code })
      .from(skus)
      .where(inArray(skus.code, [...codes]));
    return new Map(rows.map((row) => [row.code, row.id]));
  }

  async insert(
    tx: DbExecutor,
    wave: NewHistoryWave,
    rows: readonly Omit<NewHistoryRow, 'historyWaveId'>[],
  ): Promise<string> {
    const [created] = await tx
      .insert(historyWaves)
      .values(wave)
      .returning({ id: historyWaves.id });
    if (created === undefined) throw new Error('History wave insert failed');
    if (rows.length > 0) {
      await tx
        .insert(historyWaveRows)
        .values(rows.map((row) => ({ ...row, historyWaveId: created.id })));
    }
    return created.id;
  }

  async delete(id: string, executor: DbExecutor = this.db): Promise<void> {
    await executor.delete(historyWaves).where(eq(historyWaves.id, id));
  }

  /** Строки прошлых волн для PI: цены, вес, категория и КМ SKU из справочника. */
  sourceRows(historyWaveIds: readonly string[]): Promise<HistorySourceRow[]> {
    if (historyWaveIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        historyWaveId: historyWaveRows.historyWaveId,
        regionId: historyWaves.regionId,
        chainId: historyWaveRows.chainId,
        chainKind: chains.kind,
        skuId: historyWaveRows.skuId,
        categoryId: skus.categoryId,
        kmNumber: skus.kmNumber,
        ourPrice: historyWaveRows.ourPrice,
        salesQty: historyWaveRows.salesQty,
        competitorPrice: historyWaveRows.competitorPrice,
      })
      .from(historyWaveRows)
      .innerJoin(
        historyWaves,
        eq(historyWaves.id, historyWaveRows.historyWaveId),
      )
      .innerJoin(chains, eq(chains.id, historyWaveRows.chainId))
      .innerJoin(skus, eq(skus.id, historyWaveRows.skuId))
      .where(inArray(historyWaveRows.historyWaveId, [...historyWaveIds]));
  }

  private where(
    filter: HistoryWaveFilter,
    scope: RegionScope,
  ): SQL | undefined {
    return and(
      scope.whereRegion(historyWaves.regionId),
      filter.basketId === undefined
        ? undefined
        : eq(historyWaves.basketId, filter.basketId),
      filter.regionId === undefined
        ? undefined
        : eq(historyWaves.regionId, filter.regionId),
    );
  }
}
