import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, exists, type SQL } from 'drizzle-orm';
import type { WaveStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { baskets, tasks, waves } from '../../database/schema';
import type { RegionScope } from '../access/region-scope';

/** Волна одной ISO-недели (одна корзина). */
export interface WeekWave {
  id: string;
  isoYear: number;
  number: number;
  basket: { id: string; code: string; name: string };
  startsAt: Date;
  endsAt: Date;
  status: WaveStatus;
}

/** Какие задания волны видит пользователь: его регионы и, если задан, один регион. */
export interface WaveVisibility {
  scope: RegionScope;
  regionId: string | undefined;
}

/**
 * Волны, сгруппированные по ISO-неделе старта (Q-07): дашборд, профиль оператора.
 * Волна видна, если у неё есть задания в зоне видимости (и в выбранном регионе).
 */
@Injectable()
export class WaveWeeksRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Неделя самой поздней по старту видимой волны. */
  async latestWeek(
    visibility: WaveVisibility,
  ): Promise<{ isoYear: number; number: number } | undefined> {
    const [row] = await this.db
      .select({ isoYear: waves.isoYear, number: waves.number })
      .from(waves)
      .where(this.visible(visibility))
      .orderBy(desc(waves.startsAt), desc(waves.id))
      .limit(1);
    return row;
  }

  /** Видимые волны недели — по коду корзины, затем по старту (у корзины их может быть несколько). */
  ofWeek(
    week: { isoYear: number; number: number },
    visibility: WaveVisibility,
  ): Promise<WeekWave[]> {
    return this.query()
      .where(
        and(
          eq(waves.isoYear, week.isoYear),
          eq(waves.number, week.number),
          this.visible(visibility),
        ),
      )
      .orderBy(asc(baskets.code), asc(waves.startsAt), asc(waves.id));
  }

  async byId(waveId: string): Promise<WeekWave | undefined> {
    const [row] = await this.query().where(eq(waves.id, waveId));
    return row;
  }

  async isVisible(
    waveId: string,
    visibility: WaveVisibility,
  ): Promise<boolean> {
    const [row] = await this.db
      .select({ id: waves.id })
      .from(waves)
      .where(and(eq(waves.id, waveId), this.visible(visibility)));
    return row !== undefined;
  }

  private query() {
    return this.db
      .select({
        id: waves.id,
        isoYear: waves.isoYear,
        number: waves.number,
        basket: { id: baskets.id, code: baskets.code, name: baskets.name },
        startsAt: waves.startsAt,
        endsAt: waves.endsAt,
        status: waves.status,
      })
      .from(waves)
      .innerJoin(baskets, eq(baskets.id, waves.basketId));
  }

  private visible({ scope, regionId }: WaveVisibility): SQL | undefined {
    if (scope.allRegions && regionId === undefined) return undefined;
    return exists(
      this.db
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.waveId, waves.id),
            scope.whereRegion(tasks.regionId),
            regionId === undefined ? undefined : eq(tasks.regionId, regionId),
          ),
        ),
    );
  }
}
