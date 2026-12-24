import { Inject, Injectable } from '@nestjs/common';
import {
  aliasedTable,
  and,
  count,
  desc,
  eq,
  lt,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import { addMs, MS_PER_DAY } from '../../../common/time/clock';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import {
  categories,
  skus,
  taskRows,
  tasks,
  waves,
} from '../../../database/schema';
import {
  averagePrice,
  observedPriceOf,
  pricedRow,
} from '../../analytics/observed-price';
import { visibleRegion } from '../../wave-weeks/task-visibility';
import type { WaveVisibility } from '../../wave-weeks/wave-weeks.repository';
import type { SkuPairAggregate } from '../domain/price-changes';
import { PriceComparison } from '../widget.enums';
import { MONTH_COMPARISON_DAYS } from '../widgets.constants';

const previousRows = aliasedTable(taskRows, 'previous_rows');
const previousTasks = aliasedTable(tasks, 'previous_tasks');

/** Сбор, для которого ищем сравнение: корзина, ISO-неделя и старт. */
export interface ComparedWave {
  basketId: string;
  isoYear: number;
  number: number;
  startsAt: Date;
}

/** Кандидат в сравнение: сбор той же корзины из одной более ранней недели. */
export interface EarlierWave {
  id: string;
  startsAt: Date;
}

/**
 * Сравнение цен двух волн одной корзины (BE-7.04, «Самые подорожавшие», «Цены по категориям»):
 * пары «тот же SKU в том же маркете» в обеих волнах, обе строки с наблюдённой ценой.
 */
@Injectable()
export class PriceChangesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Сборы той же корзины из самой поздней более ранней ISO-недели (для сравнения с месяцем —
   * со стартом не позже чем за 4 недели). Другие сборы той же недели не берём: один из них
   * может ещё идти и быть почти пустым.
   */
  async comparisonCandidates(
    wave: ComparedWave,
    compare: PriceComparison,
  ): Promise<EarlierWave[]> {
    const eligible = and(
      eq(waves.basketId, wave.basketId),
      or(
        lt(waves.isoYear, wave.isoYear),
        and(eq(waves.isoYear, wave.isoYear), lt(waves.number, wave.number)),
      ),
      compare === PriceComparison.Month
        ? lte(
            waves.startsAt,
            addMs(wave.startsAt, -MONTH_COMPARISON_DAYS * MS_PER_DAY),
          )
        : undefined,
    );
    const [week] = await this.db
      .select({ isoYear: waves.isoYear, number: waves.number })
      .from(waves)
      .where(eligible)
      .orderBy(desc(waves.startsAt))
      .limit(1);
    if (week === undefined) return [];
    return this.db
      .select({ id: waves.id, startsAt: waves.startsAt })
      .from(waves)
      .where(
        and(
          eligible,
          eq(waves.isoYear, week.isoYear),
          eq(waves.number, week.number),
        ),
      );
  }

  skuPairs(
    currentWaveId: string,
    previousWaveId: string,
    visibility: WaveVisibility,
    categoryId: string | undefined,
  ): Promise<SkuPairAggregate[]> {
    const current = observedPriceOf();
    const previous = observedPriceOf(previousRows);
    return this.db
      .select({
        skuId: skus.id,
        skuCode: skus.code,
        skuName: skus.name,
        category: {
          id: categories.id,
          nameRu: categories.nameRu,
          nameUz: categories.nameUz,
          nameEn: categories.nameEn,
        },
        pairs: count(),
        current: averagePrice(),
        previous: averagePrice(previousRows),
        ratio: sql<number>`avg(${current} / ${previous})`.mapWith(Number),
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(skus, eq(skus.id, taskRows.skuId))
      .leftJoin(categories, eq(categories.id, skus.categoryId))
      .innerJoin(
        previousRows,
        and(
          eq(previousRows.skuId, taskRows.skuId),
          eq(previousRows.storeId, taskRows.storeId),
        ),
      )
      .innerJoin(
        previousTasks,
        and(
          eq(previousTasks.id, previousRows.taskId),
          eq(previousTasks.waveId, previousWaveId),
        ),
      )
      .where(
        and(
          eq(tasks.waveId, currentWaveId),
          visibleRegion(visibility),
          categoryId === undefined
            ? undefined
            : eq(skus.categoryId, categoryId),
          pricedRow(),
          pricedRow(previousRows),
        ),
      )
      .groupBy(
        skus.id,
        skus.code,
        skus.name,
        categories.id,
        categories.nameRu,
        categories.nameUz,
        categories.nameEn,
      )
      .then((rows) =>
        rows.map(({ category, ...row }) => ({
          ...row,
          category: category ?? {
            id: null,
            nameRu: null,
            nameUz: null,
            nameEn: null,
          },
        })),
      );
  }
}
