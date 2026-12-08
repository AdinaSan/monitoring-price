import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import {
  basketItems,
  baskets,
  taskRows,
  tasks,
  waves,
} from '../../../database/schema';
import { medianPrice, pricedRow } from '../../analytics/observed-price';
import { visibleRegion } from '../../wave-weeks/task-visibility';
import type { WaveVisibility } from '../../wave-weeks/wave-weeks.repository';

export interface WaveSkuMedian {
  waveId: string;
  skuId: string;
  price: number;
}

export interface RegionSkuMedian {
  waveId: string;
  regionId: string;
  skuId: string;
  price: number;
}

/**
 * Медианные цены SKU для «Стоимости корзины» и «Сравнения регионов» (BE-7.04): по волне
 * (все маркеты зоны видимости) или по волне и региону.
 */
@Injectable()
export class BasketCostRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async waveMedians(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<WaveSkuMedian[]> {
    if (waveIds.length === 0) return [];
    return this.db
      .select({
        waveId: tasks.waveId,
        skuId: taskRows.skuId,
        price: medianPrice(),
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(this.rowsOf(waveIds, visibility))
      .groupBy(tasks.waveId, taskRows.skuId);
  }

  async regionMedians(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<RegionSkuMedian[]> {
    if (waveIds.length === 0) return [];
    return this.db
      .select({
        waveId: tasks.waveId,
        regionId: tasks.regionId,
        skuId: taskRows.skuId,
        price: medianPrice(),
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(this.rowsOf(waveIds, visibility))
      .groupBy(tasks.waveId, tasks.regionId, taskRows.skuId);
  }

  /** Сколько SKU в составе корзины каждой волны (версия, зафиксированная на старте). */
  async itemCounts(waveIds: readonly string[]): Promise<Map<string, number>> {
    if (waveIds.length === 0) return new Map();
    const rows = await this.db
      .select({ waveId: waves.id, items: count(basketItems.id) })
      .from(waves)
      .innerJoin(basketItems, eq(basketItems.versionId, waves.basketVersionId))
      .where(inArray(waves.id, [...waveIds]))
      .groupBy(waves.id);
    return new Map(rows.map((row) => [row.waveId, row.items]));
  }

  async baskets(
    basketIds: readonly string[],
  ): Promise<{ id: string; code: string; name: string }[]> {
    if (basketIds.length === 0) return [];
    return this.db
      .select({ id: baskets.id, code: baskets.code, name: baskets.name })
      .from(baskets)
      .where(inArray(baskets.id, [...basketIds]))
      .orderBy(baskets.code);
  }

  private rowsOf(waveIds: readonly string[], visibility: WaveVisibility) {
    return and(
      inArray(tasks.waveId, [...waveIds]),
      visibleRegion(visibility),
      pricedRow(),
    );
  }
}
