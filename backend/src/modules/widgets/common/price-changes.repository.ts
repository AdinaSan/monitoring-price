import { Inject, Injectable } from '@nestjs/common';
import { aliasedTable, and, count, desc, eq, lt, lte, sql } from 'drizzle-orm';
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

/** Волна, с которой сравниваем: id корзины и старт. */
export interface ComparedWave {
  id: string;
  basketId: string;
  startsAt: Date;
}

/**
 * Сравнение цен двух волн одной корзины (BE-7.04, «Самые подорожавшие», «Цены по категориям»):
 * пары «тот же SKU в том же маркете» в обеих волнах, обе строки с наблюдённой ценой.
 */
@Injectable()
export class PriceChangesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Волна сравнения той же корзины: прошлая или не позже чем за 4 недели. */
  async comparisonWaveId(
    wave: ComparedWave,
    compare: PriceComparison,
  ): Promise<string | undefined> {
    const before =
      compare === PriceComparison.Month
        ? lte(
            waves.startsAt,
            addMs(wave.startsAt, -MONTH_COMPARISON_DAYS * MS_PER_DAY),
          )
        : lt(waves.startsAt, wave.startsAt);
    const [row] = await this.db
      .select({ id: waves.id })
      .from(waves)
      .where(and(eq(waves.basketId, wave.basketId), before))
      .orderBy(desc(waves.startsAt))
      .limit(1);
    return row?.id;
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
