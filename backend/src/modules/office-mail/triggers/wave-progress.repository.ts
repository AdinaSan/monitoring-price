import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, inArray } from 'drizzle-orm';
import { MarketStatus } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { baskets, regions, tasks, waves } from '../../../database/schema';

/** Статусы маркета, при которых сбор в регионе ещё идёт. */
const OPEN_STATUSES = [
  MarketStatus.NotStarted,
  MarketStatus.InProgress,
  MarketStatus.Rework,
];

export interface RegionWaveProgress {
  open: number;
  collected: number;
  notCollected: number;
}

/** Ход волны в регионе для письма «волна собрана». */
@Injectable()
export class WaveProgressRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async progress(
    waveId: string,
    regionId: string,
  ): Promise<RegionWaveProgress> {
    const rows = await this.db
      .select({ status: tasks.status, total: count() })
      .from(tasks)
      .where(and(eq(tasks.waveId, waveId), eq(tasks.regionId, regionId)))
      .groupBy(tasks.status);
    const sum = (statuses: readonly MarketStatus[]) =>
      rows
        .filter((row) => statuses.includes(row.status))
        .reduce((total, row) => total + row.total, 0);
    return {
      open: sum(OPEN_STATUSES),
      collected: sum([MarketStatus.Collected, MarketStatus.Approved]),
      notCollected: sum([MarketStatus.NotCollected]),
    };
  }

  async describe(waveId: string, regionId: string) {
    const [wave] = await this.db
      .select({
        number: waves.number,
        basket: baskets.code,
        startsAt: waves.startsAt,
        endsAt: waves.endsAt,
      })
      .from(waves)
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .where(eq(waves.id, waveId));
    const [region] = await this.db
      .select({ ru: regions.nameRu, uz: regions.nameUz, en: regions.nameEn })
      .from(regions)
      .where(inArray(regions.id, [regionId]));
    return wave && region ? { ...wave, region } : undefined;
  }
}
