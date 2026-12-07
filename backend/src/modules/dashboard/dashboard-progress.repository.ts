import { Inject, Injectable } from '@nestjs/common';
import { and, count, countDistinct, eq, isNotNull, ne, sql } from 'drizzle-orm';
import { type MarketStatus, RowStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { taskRows, tasks, waves } from '../../database/schema';
import { visibleTasksOf } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';
import type { DayBasketCount } from './domain/collection-days';

/** Формат дня в SQL — как `formatLocalDate`. */
const DAY_FORMAT = 'YYYY-MM-DD';
/**
 * Группировка по номерам колонок: выражение дня с параметрами (пояс, формат) в SELECT и в GROUP BY
 * получает разные номера параметров, и Postgres не считает их одним выражением.
 */
const BY_FIRST_TWO_COLUMNS = sql.raw('1, 2');

export interface RegionStatusCount {
  regionId: string;
  status: MarketStatus;
  tasks: number;
}

export interface RegionRowCount {
  regionId: string;
  status: RowStatus;
  rows: number;
  withWarnings: number;
}

export interface RegionStoreCount {
  regionId: string;
  stores: number;
}

/** Агрегаты сводки дашборда (BE-5.09): всё считается в SQL, по заданиям выбранных волн. */
@Injectable()
export class DashboardProgressRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  taskStatuses(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<RegionStatusCount[]> {
    return this.db
      .select({
        regionId: tasks.regionId,
        status: tasks.status,
        tasks: count(),
      })
      .from(tasks)
      .where(visibleTasksOf(waveIds, visibility))
      .groupBy(tasks.regionId, tasks.status);
  }

  /** Разных маркетов по регионам и всего (маркет в нескольких корзинах считается один раз). */
  async stores(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<{ byRegion: RegionStoreCount[]; total: number }> {
    const where = visibleTasksOf(waveIds, visibility);
    const [byRegion, [total]] = await Promise.all([
      this.db
        .select({
          regionId: tasks.regionId,
          stores: countDistinct(tasks.storeId),
        })
        .from(tasks)
        .where(where)
        .groupBy(tasks.regionId),
      this.db
        .select({ value: countDistinct(tasks.storeId) })
        .from(tasks)
        .where(where),
    ]);
    return { byRegion, total: total?.value ?? 0 };
  }

  rowStatuses(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<RegionRowCount[]> {
    return this.db
      .select({
        regionId: tasks.regionId,
        status: taskRows.status,
        rows: count(),
        withWarnings:
          sql<number>`count(*) filter (where cardinality(${taskRows.warnings}) > 0)`.mapWith(
            Number,
          ),
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(visibleTasksOf(waveIds, visibility))
      .groupBy(tasks.regionId, taskRows.status);
  }

  /** Строк, отмеченных оператором, по дню последней отметки (в `timeZone`) и корзине. */
  enteredByDay(
    waveIds: readonly string[],
    visibility: WaveVisibility,
    timeZone: string,
  ): Promise<DayBasketCount[]> {
    const day = sql<string>`to_char(${taskRows.enteredAt} at time zone ${timeZone}, ${DAY_FORMAT})`;
    return this.db
      .select({ date: day, basketId: waves.basketId, rows: count() })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .where(
        and(
          visibleTasksOf(waveIds, visibility),
          isNotNull(taskRows.enteredAt),
          ne(taskRows.status, RowStatus.NotMarked),
        ),
      )
      .groupBy(BY_FIRST_TWO_COLUMNS);
  }
}
