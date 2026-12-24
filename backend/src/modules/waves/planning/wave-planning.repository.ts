import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, type SQL } from 'drizzle-orm';
import { BasketComposition, BasketVersionStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import {
  basketSchedules,
  basketVersions,
  baskets,
  waves,
} from '../../../database/schema';
import { basketCoverage } from '../../baskets/basket-coverage';
import type { LastWave } from '../schedule/wave-window';

export type ScheduleRow = typeof basketSchedules.$inferSelect;

/** Всё, что нужно планировщику и превью по одной корзине. */
export interface BasketPlanningRow {
  basketId: string;
  code: string;
  archived: boolean;
  schedule: ScheduleRow | null;
  activeVersionId: string | null;
  /** Состав по набору или списку: версия собирается из справочника перед сбором. */
  fromDirectory: boolean;
  lastWave: LastWave | null;
  /** Маркетов, которые получат задание (правила TaskGenerator). */
  collectableStores: number;
}

/** Чтение расписаний, активных версий и последних волн корзин для планировщика (BE-2.07). */
@Injectable()
export class WavePlanningRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Корзины с расписанием, активной версией и последней волной: все или только перечисленные (3 запроса). */
  async candidates(
    basketIds?: readonly string[],
  ): Promise<BasketPlanningRow[]> {
    const byBasket = (column: typeof baskets.id | typeof waves.basketId) =>
      basketIds === undefined ? undefined : inArray(column, [...basketIds]);
    const [rows, lastWaves, coverage] = await Promise.all([
      this.db
        .select({
          basketId: baskets.id,
          code: baskets.code,
          archivedAt: baskets.archivedAt,
          composition: baskets.composition,
          schedule: basketSchedules,
          activeVersionId: basketVersions.id,
        })
        .from(baskets)
        .leftJoin(basketSchedules, eq(basketSchedules.basketId, baskets.id))
        .leftJoin(
          basketVersions,
          and(
            eq(basketVersions.basketId, baskets.id),
            eq(basketVersions.status, BasketVersionStatus.Active),
          ),
        )
        .where(byBasket(baskets.id))
        .orderBy(baskets.code),
      this.lastWaves(byBasket(waves.basketId)),
      basketCoverage(this.db, basketIds),
    ]);
    return rows.map((row) => ({
      basketId: row.basketId,
      code: row.code,
      archived: row.archivedAt !== null,
      schedule: row.schedule,
      activeVersionId: row.activeVersionId,
      fromDirectory: row.composition !== BasketComposition.File,
      lastWave: lastWaves.get(row.basketId) ?? null,
      collectableStores: coverage.get(row.basketId)?.collectableStores ?? 0,
    }));
  }

  /** Последняя по старту волна каждой корзины. */
  private async lastWaves(
    where: SQL | undefined,
  ): Promise<Map<string, LastWave>> {
    const rows = await this.db
      .selectDistinctOn([waves.basketId], {
        basketId: waves.basketId,
        startsAt: waves.startsAt,
      })
      .from(waves)
      .where(where)
      .orderBy(waves.basketId, desc(waves.startsAt));
    return new Map(rows.map(({ basketId, ...wave }) => [basketId, wave]));
  }
}
