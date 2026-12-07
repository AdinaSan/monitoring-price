import { and, eq, inArray, type SQL, sql } from 'drizzle-orm';
import { tasks } from '../../database/schema';
import type { WaveVisibility } from './wave-weeks.repository';

/** Задания выбранных волн в зоне видимости и (если задан) в одном регионе. */
export function visibleTasksOf(
  waveIds: readonly string[],
  visibility: WaveVisibility,
): SQL | undefined {
  return and(
    waveIds.length === 0 ? sql`false` : inArray(tasks.waveId, [...waveIds]),
    visibleRegion(visibility),
  );
}

/** Только регионы зоны видимости и выбранный регион. */
export function visibleRegion({
  scope,
  regionId,
}: WaveVisibility): SQL | undefined {
  return and(
    scope.whereRegion(tasks.regionId),
    regionId === undefined ? undefined : eq(tasks.regionId, regionId),
  );
}
