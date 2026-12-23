import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { MarketStatus, WaveStatus } from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import {
  cities,
  storeAssignments,
  stores,
  tasks,
  waves,
} from '../../database/schema';

export interface UnassignedInRegions {
  stores: number;
  tasks: number;
}

/**
 * Оператор больше не работает в регионе: его постоянные закрепления там уходят в архив, а
 * задания «Не начат» активных волн становятся свободными. Начатые задания остаются за ним.
 */
@Injectable()
export class OperatorRegionTasksRepository {
  async unassign(
    operatorId: string,
    regionIds: readonly string[],
    at: Date,
    actorId: string,
    tx: DbExecutor,
  ): Promise<UnassignedInRegions> {
    if (regionIds.length === 0) {
      return { stores: 0, tasks: 0 };
    }
    const regionStores = tx
      .select({ id: stores.id })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(inArray(cities.regionId, [...regionIds]));
    const archived = await tx
      .update(storeAssignments)
      .set({ archivedAt: at, updatedBy: actorId })
      .where(
        and(
          eq(storeAssignments.operatorId, operatorId),
          isNull(storeAssignments.archivedAt),
          inArray(storeAssignments.storeId, regionStores),
        ),
      )
      .returning({ id: storeAssignments.id });
    const activeWaves = tx
      .select({ id: waves.id })
      .from(waves)
      .where(eq(waves.status, WaveStatus.Active));
    const freed = await tx
      .update(tasks)
      .set({ operatorId: null, assignmentKind: null })
      .where(
        and(
          eq(tasks.operatorId, operatorId),
          eq(tasks.status, MarketStatus.NotStarted),
          inArray(tasks.regionId, [...regionIds]),
          inArray(tasks.waveId, activeWaves),
        ),
      )
      .returning({ id: tasks.id });
    return { stores: archived.length, tasks: freed.length };
  }
}
