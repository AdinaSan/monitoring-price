import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, exists, type SQL, sql } from 'drizzle-orm';
import { MarketStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { historyWaves, stores, tasks, waves } from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import { type IndexWave, WaveSource } from './domain/index-wave';

/** Какие волны видит пользователь: его регионы и, если задан, один регион. */
export interface WaveFilter {
  scope: RegionScope;
  regionId: string | undefined;
}

/**
 * Волны для индексов (BE-11.01, BE-11.04): собранные (`waves`) и загруженные из Excel
 * (`history_waves`) — по id, по неделе и по корзине для трендов.
 */
@Injectable()
export class IndexWavesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async find(id: string): Promise<IndexWave | undefined> {
    const [collected] = await this.collected().where(eq(waves.id, id));
    if (collected !== undefined) return toCollected(collected);
    const [imported] = await this.imported().where(eq(historyWaves.id, id));
    return imported === undefined ? undefined : toImported(imported);
  }

  /** Собранные волны корзины за последние `weeks` недель со сборами в видимых регионах, новые сверху. */
  async collectedOfBasket(
    basketId: string,
    filter: WaveFilter,
    weeks: number,
  ): Promise<IndexWave[]> {
    const ofBasket = and(eq(waves.basketId, basketId), this.visible(filter));
    const lastWeeks = this.db
      .selectDistinct({ isoYear: waves.isoYear, number: waves.number })
      .from(waves)
      .where(ofBasket)
      .orderBy(desc(waves.isoYear), desc(waves.number))
      .limit(weeks)
      .as('last_weeks');
    const rows = await this.collected()
      .innerJoin(
        lastWeeks,
        and(
          eq(lastWeeks.isoYear, waves.isoYear),
          eq(lastWeeks.number, waves.number),
        ),
      )
      .where(ofBasket)
      .orderBy(desc(waves.startsAt), desc(waves.id));
    return rows.map(toCollected);
  }

  /** Прошлые волны корзины в видимых регионах (и в регионе фильтра), новые сверху. */
  async importedOfBasket(
    basketId: string,
    filter: WaveFilter,
  ): Promise<IndexWave[]> {
    const rows = await this.imported()
      .where(and(eq(historyWaves.basketId, basketId), this.importedIn(filter)))
      .orderBy(desc(historyWaves.startsAt), desc(historyWaves.id));
    return rows.map(toImported);
  }

  /** Прошлые волны всех корзин одной недели в видимых регионах. */
  async importedOfWeek(
    week: { isoYear: number; number: number },
    filter: WaveFilter,
  ): Promise<IndexWave[]> {
    const rows = await this.imported().where(
      and(
        eq(historyWaves.isoYear, week.isoYear),
        eq(historyWaves.number, week.number),
        this.importedIn(filter),
      ),
    );
    return rows.map(toImported);
  }

  /** Сети сбора, у которых в видимых регионах нет ни одного утверждённого маркета. */
  async awaitingApproval(
    waveId: string,
    { scope, regionId }: WaveFilter,
  ): Promise<{ chainId: string; markets: number }[]> {
    return this.db
      .select({ chainId: stores.chainId, markets: count() })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(
        and(
          eq(tasks.waveId, waveId),
          scope.whereRegion(tasks.regionId),
          regionId === undefined ? undefined : eq(tasks.regionId, regionId),
        ),
      )
      .groupBy(stores.chainId)
      .having(
        sql`count(*) filter (where ${tasks.status} = ${MarketStatus.Approved}) = 0`,
      )
      .orderBy(stores.chainId);
  }

  private collected() {
    return this.db
      .select({
        id: waves.id,
        basketId: waves.basketId,
        isoYear: waves.isoYear,
        number: waves.number,
        startsAt: waves.startsAt,
        endsAt: waves.endsAt,
      })
      .from(waves)
      .$dynamic();
  }

  private imported() {
    return this.db
      .select({
        id: historyWaves.id,
        basketId: historyWaves.basketId,
        isoYear: historyWaves.isoYear,
        number: historyWaves.number,
        startsAt: historyWaves.startsAt,
        regionId: historyWaves.regionId,
      })
      .from(historyWaves)
      .$dynamic();
  }

  private importedIn({ scope, regionId }: WaveFilter): SQL | undefined {
    return and(
      scope.whereRegion(historyWaves.regionId),
      regionId === undefined ? undefined : eq(historyWaves.regionId, regionId),
    );
  }

  private visible({ scope, regionId }: WaveFilter): SQL | undefined {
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

interface WaveRow {
  id: string;
  basketId: string;
  isoYear: number;
  number: number;
  startsAt: Date;
}

function toCollected(row: WaveRow & { endsAt: Date }): IndexWave {
  return { ...row, source: WaveSource.Collected, regionId: null };
}

function toImported(row: WaveRow & { regionId: string }): IndexWave {
  return { ...row, source: WaveSource.Imported, endsAt: null };
}
