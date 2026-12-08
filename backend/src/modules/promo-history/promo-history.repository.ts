import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  chains,
  promoTypes,
  skus,
  stores,
  taskRows,
  tasks,
  waves,
} from '../../database/schema';
import { pricedRow } from '../analytics/observed-price';
import type { SkuRef } from '../analytics/dto/analytics-refs.dto';
import { visibleRegion } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';
import type { PromoObservation } from './domain/promo-observation';

/** Наблюдения одного SKU: волны периода, регионы пользователя, (опционально) одна сеть. */
export interface PromoObservationFilter {
  skuId: string;
  waveIds: readonly string[];
  visibility: WaveVisibility;
  chainId: string | undefined;
}

/**
 * Наблюдения SKU в маркетах конкурентов для истории промо (BE-7.03): строки с ценой
 * (см. `pricedRow`) — и с акцией, и без (без акции эпизод заканчивается). Индекс
 * `task_rows_sku_store_idx` ведёт выборку по SKU.
 */
@Injectable()
export class PromoHistoryRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async sku(skuId: string): Promise<SkuRef | undefined> {
    const [row] = await this.db
      .select({ id: skus.id, code: skus.code, name: skus.name })
      .from(skus)
      .where(eq(skus.id, skuId));
    return row;
  }

  async observations(
    filter: PromoObservationFilter,
  ): Promise<PromoObservation[]> {
    if (filter.waveIds.length === 0) return [];
    const rows = await this.db
      .select({
        storeId: stores.id,
        storeName: stores.name,
        chainId: chains.id,
        chainName: chains.name,
        chainKind: chains.kind,
        regionId: tasks.regionId,
        isoYear: waves.isoYear,
        number: waves.number,
        startsAt: waves.startsAt,
        isPromo: taskRows.isPromo,
        shelfPrice: taskRows.shelfPrice,
        regularPrice: taskRows.regularPrice,
        cardPrice: taskRows.cardPrice,
        discountPercent: taskRows.promoDiscountPercent,
        promoUntil: taskRows.promoUntil,
        note: taskRows.promoNote,
        mechanic: {
          id: promoTypes.id,
          code: promoTypes.code,
          nameRu: promoTypes.nameRu,
          nameUz: promoTypes.nameUz,
          nameEn: promoTypes.nameEn,
          paidQty: promoTypes.paidQty,
          freeQty: promoTypes.freeQty,
        },
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(stores, eq(stores.id, taskRows.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .leftJoin(promoTypes, eq(promoTypes.id, taskRows.promoTypeId))
      .where(
        and(
          eq(taskRows.skuId, filter.skuId),
          inArray(tasks.waveId, [...filter.waveIds]),
          visibleRegion(filter.visibility),
          filter.chainId === undefined
            ? undefined
            : eq(stores.chainId, filter.chainId),
          pricedRow(),
        ),
      );
    return rows.map((row) => ({
      storeId: row.storeId,
      storeName: row.storeName,
      chainId: row.chainId,
      chainName: row.chainName,
      chainKind: row.chainKind,
      regionId: row.regionId,
      week: {
        isoYear: row.isoYear,
        number: row.number,
        startsAt: row.startsAt,
      },
      isPromo: row.isPromo,
      mechanic: row.mechanic,
      shelfPrice: row.shelfPrice,
      regularPrice: row.regularPrice,
      cardPrice: row.cardPrice,
      discountPercent: row.discountPercent,
      promoUntil: row.promoUntil,
      note: row.note,
    }));
  }
}
