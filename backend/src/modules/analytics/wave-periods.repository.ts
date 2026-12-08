import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, exists, gt, lte, type SQL } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { tasks, waves } from '../../database/schema';
import { visibleRegion } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';

/** Волна периода: для оси недель и фильтра заданий. */
export interface PeriodWave {
  id: string;
  basketId: string;
  isoYear: number;
  number: number;
  startsAt: Date;
}

/** Какие волны видит пользователь: регионы и (если задана) одна корзина. */
export interface PeriodFilter {
  visibility: WaveVisibility;
  basketId: string | undefined;
}

/**
 * Волны за последние N недель (BE-7.03, BE-7.04): видимы, если у волны есть задания
 * в зоне видимости пользователя (и в выбранном регионе), как у `WaveWeeksRepository`.
 */
@Injectable()
export class WavePeriodsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Самая поздняя по старту видимая волна. */
  async latest(
    filter: PeriodFilter,
  ): Promise<{ id: string; startsAt: Date } | undefined> {
    const [row] = await this.db
      .select({ id: waves.id, startsAt: waves.startsAt })
      .from(waves)
      .where(this.visible(filter))
      .orderBy(desc(waves.startsAt), desc(waves.id))
      .limit(1);
    return row;
  }

  /** Видимые волны со стартом в `(from, to]` — по старту. */
  between(from: Date, to: Date, filter: PeriodFilter): Promise<PeriodWave[]> {
    return this.db
      .select({
        id: waves.id,
        basketId: waves.basketId,
        isoYear: waves.isoYear,
        number: waves.number,
        startsAt: waves.startsAt,
      })
      .from(waves)
      .where(
        and(
          gt(waves.startsAt, from),
          lte(waves.startsAt, to),
          this.visible(filter),
        ),
      )
      .orderBy(asc(waves.startsAt), asc(waves.id));
  }

  private visible({ visibility, basketId }: PeriodFilter): SQL | undefined {
    const region =
      visibility.scope.allRegions && visibility.regionId === undefined
        ? undefined
        : exists(
            this.db
              .select({ id: tasks.id })
              .from(tasks)
              .where(
                and(eq(tasks.waveId, waves.id), visibleRegion(visibility)),
              ),
          );
    return and(
      basketId === undefined ? undefined : eq(waves.basketId, basketId),
      region,
    );
  }
}
