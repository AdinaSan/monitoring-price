import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { taskRows, tasks, waves } from '../../../database/schema';
import { pricedRow } from '../../analytics/observed-price';
import { visibleRegion } from '../../wave-weeks/task-visibility';
import type { WaveVisibility } from '../../wave-weeks/wave-weeks.repository';

/** В каких сборах уже есть цены в зоне видимости пользователя (свежий сбор ещё пуст). */
@Injectable()
export class PricedWavesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async pricedAmong(
    waveIds: readonly string[],
    visibility: WaveVisibility,
  ): Promise<Set<string>> {
    if (waveIds.length === 0) return new Set();
    const rows = await this.db
      .selectDistinct({ waveId: tasks.waveId })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(
        and(
          inArray(tasks.waveId, [...waveIds]),
          visibleRegion(visibility),
          pricedRow(),
        ),
      );
    return new Set(rows.map((row) => row.waveId));
  }

  /** Самый поздний по старту сбор корзины с ценами; таких нет — undefined. */
  async latestPricedWaveId(
    basketId: string,
    visibility: WaveVisibility,
  ): Promise<string | undefined> {
    const [row] = await this.db
      .select({ id: waves.id })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .where(
        and(
          eq(waves.basketId, basketId),
          visibleRegion(visibility),
          pricedRow(),
        ),
      )
      .orderBy(desc(waves.startsAt), desc(waves.id))
      .limit(1);
    return row?.id;
  }
}
