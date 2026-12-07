import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { PiMode } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { piSnapshots, waves } from '../../database/schema';
import type { PiItem } from './domain/pi-calculation';

/** Формула, по которой посчитан снимок (Q-48). */
export interface SnapshotFormula {
  formula: string;
  version: number;
}

/** Снимки официального PI волны (`pi_snapshots`, Q-02): пересчёт заменяет прежний снимок. */
@Injectable()
export class PiSnapshotsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async basketOf(
    waveId: string,
    executor: DbExecutor = this.db,
  ): Promise<string | undefined> {
    const [wave] = await executor
      .select({ basketId: waves.basketId })
      .from(waves)
      .where(eq(waves.id, waveId));
    return wave?.basketId;
  }

  async replace(
    tx: DbExecutor,
    target: { waveId: string; basketId: string; at: Date },
    items: readonly PiItem[],
    formula: SnapshotFormula,
  ): Promise<number> {
    await tx.delete(piSnapshots).where(eq(piSnapshots.waveId, target.waveId));
    if (items.length === 0) return 0;
    await tx.insert(piSnapshots).values(
      items.map((item) => ({
        waveId: target.waveId,
        basketId: target.basketId,
        chainId: item.chainId,
        regionId: item.regionId,
        productGroup: null,
        mode: PiMode.Fact,
        exactMatchOnly: false,
        pi: item.pi,
        foundCount: item.found,
        totalCount: item.total,
        analogCount: item.analog,
        ourTurnover: item.ourTurnover,
        competitorTurnover: item.competitorTurnover,
        formula: formula.formula,
        metricVersion: formula.version,
        createdAt: target.at,
      })),
    );
    return items.length;
  }
}
