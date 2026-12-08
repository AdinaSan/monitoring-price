import {
  AssignmentKind,
  MarketStatus,
  WaveCloseReason,
  WaveStatus,
} from '../../src/common/enums';
import { addMs, MS_PER_DAY, MS_PER_HOUR } from '../../src/common/time/clock';
import { isoWeekOf } from '../../src/modules/waves/schedule/local-date';
import { localDateOf } from '../../src/modules/waves/schedule/time-zone';
import { tasks, waveCompetitors, waves } from '../../src/database/schema';
import type { TestDatabase } from '../../src/database/testing/pglite-database';
import { one } from '../fixtures/app-rows-catalog';
import type { PerfCatalog } from './perf-seed-catalog';
import type { PerfVolumes } from './perf-volumes';
import { seedRowsSql } from './perf-seed-rows';

export interface PerfWaves {
  currentWaveId: string;
  pastWaveIds: string[];
}

/** Текущая волна W51 2026; прошлые — недели перед ней (номер и год ISO — по дате старта). */
export const CURRENT_WAVE_START = new Date('2026-12-14T00:00:00+05:00');
const WAVE_TIME_ZONE = 'Asia/Tashkent';
const COLLECTION_MS = 3 * MS_PER_DAY;
const WEEK_MS = 7 * MS_PER_DAY;
/** Доли маркетов текущей волны по статусам: из 10 — 4 в работе, 3 собрано, 3 не начато. */
const IN_PROGRESS_OF_10 = 4;
const COLLECTED_OF_10 = 3;

/** Статус маркета текущей волны по номеру маркета (детерминированно). */
export function currentStatusOf(storeIndex: number): MarketStatus {
  const slot = storeIndex % 10;
  if (slot < IN_PROGRESS_OF_10) return MarketStatus.InProgress;
  if (slot < IN_PROGRESS_OF_10 + COLLECTED_OF_10) return MarketStatus.Collected;
  return MarketStatus.NotStarted;
}

/**
 * Волны: `pastWaves` закрытых по сроку с утверждёнными маркетами и текущая активная, задания
 * «маркет × KVI» с постоянным оператором маркета. Строки, история, визиты и фото — SQL
 * insert … select (perf-seed-rows): сотни тысяч строк не проходят через приложение.
 */
export async function seedPerfWaves(
  db: TestDatabase,
  catalog: PerfCatalog,
  volumes: PerfVolumes,
  reviewerId: string,
): Promise<PerfWaves> {
  const pastWaveIds: string[] = [];
  let currentWaveId = '';
  for (let back = volumes.pastWaves; back >= 0; back--) {
    const startsAt = addMs(CURRENT_WAVE_START, -back * WEEK_MS);
    const endsAt = addMs(startsAt, COLLECTION_MS);
    const closed = back > 0;
    // Год истории переходит через Новый год: неделя и год ISO считаются по дате, а не «51 − n».
    const { isoYear, week } = isoWeekOf(localDateOf(startsAt, WAVE_TIME_ZONE));
    const wave = one(
      await db
        .insert(waves)
        .values({
          basketId: catalog.basketId,
          basketVersionId: catalog.versionId,
          isoYear,
          number: week,
          startsAt,
          endsAt,
          weightsFrozenAt: startsAt,
          status: closed ? WaveStatus.Closed : WaveStatus.Active,
          closedAt: closed ? endsAt : null,
          closeReason: closed ? WaveCloseReason.Deadline : null,
        })
        .returning({ id: waves.id }),
    );
    await db
      .insert(waveCompetitors)
      .values(
        catalog.chainIds.map((chainId) => ({ waveId: wave.id, chainId })),
      );
    await db.insert(tasks).values(
      catalog.stores.map((store, i) => {
        const status = closed ? MarketStatus.Approved : currentStatusOf(i);
        const started = status !== MarketStatus.NotStarted;
        const collected =
          status === MarketStatus.Approved || status === MarketStatus.Collected;
        return {
          waveId: wave.id,
          storeId: store.id,
          regionId: store.regionId,
          operatorId: catalog.operatorIds[i % catalog.operatorIds.length],
          assignmentKind: AssignmentKind.Permanent,
          status,
          startedAt: started ? addMs(startsAt, MS_PER_HOUR) : null,
          collectedAt: collected ? addMs(startsAt, 2 * MS_PER_HOUR) : null,
          approvedAt: closed ? endsAt : null,
          approvedBy: closed ? reviewerId : null,
        };
      }),
    );
    if (closed) pastWaveIds.push(wave.id);
    else currentWaveId = wave.id;
  }
  for (const statement of seedRowsSql(volumes, reviewerId)) {
    await db.execute(statement);
  }
  return { currentWaveId, pastWaveIds };
}
