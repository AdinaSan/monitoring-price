import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, isNull, notInArray } from 'drizzle-orm';
import {
  AssignmentKind,
  MarketStatus,
  WaveStatus,
} from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import {
  basketOperators,
  basketStores,
  cities,
  regions,
  stores,
  tasks,
  userRegions,
  users,
  waves,
} from '../../../database/schema';
import { activeOperator } from '../../tasks/eligible-operator';

export interface BasketTask {
  id: string;
  regionId: string;
  status: MarketStatus;
  operatorId: string | null;
}

/** Связь «корзина — операторы» и задания её идущих волн. */
@Injectable()
export class BasketOperatorsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(basketId: string) {
    const [operators, regionRows, storeCounts] = await Promise.all([
      this.db
        .select({
          id: users.id,
          fullName: users.fullName,
          status: users.status,
        })
        .from(basketOperators)
        .innerJoin(users, eq(users.id, basketOperators.operatorId))
        .where(
          and(eq(basketOperators.basketId, basketId), isNull(users.archivedAt)),
        )
        .orderBy(asc(users.fullName), asc(users.id)),
      this.db
        .select({ operatorId: userRegions.userId, region: regions })
        .from(userRegions)
        .innerJoin(
          basketOperators,
          and(
            eq(basketOperators.operatorId, userRegions.userId),
            eq(basketOperators.basketId, basketId),
          ),
        )
        .innerJoin(regions, eq(regions.id, userRegions.regionId))
        .orderBy(asc(regions.sortOrder), asc(regions.id)),
      this.db
        .select({ regionId: cities.regionId, value: count() })
        .from(basketStores)
        .innerJoin(stores, eq(stores.id, basketStores.storeId))
        .innerJoin(cities, eq(cities.id, stores.cityId))
        .where(
          and(eq(basketStores.basketId, basketId), isNull(stores.archivedAt)),
        )
        .groupBy(cities.regionId),
    ]);
    const regionsOf = Map.groupBy(regionRows, (row) => row.operatorId);
    const storesIn = new Map(
      storeCounts.map((row) => [row.regionId, row.value]),
    );
    return operators.map((operator) => {
      const own = (regionsOf.get(operator.id) ?? []).map((row) => row.region);
      return {
        ...operator,
        regions: own,
        storesInRegions: own.reduce(
          (sum, region) => sum + (storesIn.get(region.id) ?? 0),
          0,
        ),
      };
    });
  }

  /** Какие из id — действующие операторы (роль, не отключён, не в архиве). */
  async assignableIds(
    operatorIds: readonly string[],
    executor: DbExecutor = this.db,
  ): Promise<string[]> {
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.id, [...operatorIds]), activeOperator()));
    return rows.map((row) => row.id);
  }

  /** Id операторов корзины без архивных. */
  async currentIds(tx: DbExecutor, basketId: string): Promise<string[]> {
    const rows = await tx
      .select({ id: basketOperators.operatorId })
      .from(basketOperators)
      .innerJoin(users, eq(users.id, basketOperators.operatorId))
      .where(
        and(eq(basketOperators.basketId, basketId), isNull(users.archivedAt)),
      )
      .orderBy(asc(basketOperators.operatorId));
    return rows.map((row) => row.id);
  }

  async insert(
    tx: DbExecutor,
    basketId: string,
    operatorIds: readonly string[],
    actorId: string,
  ): Promise<void> {
    if (operatorIds.length === 0) {
      return;
    }
    await tx
      .insert(basketOperators)
      .values(
        operatorIds.map((operatorId) => ({
          basketId,
          operatorId,
          createdBy: actorId,
        })),
      )
      .onConflictDoNothing();
  }

  /** Убирает операторов из корзины. */
  async remove(
    tx: DbExecutor,
    basketId: string,
    operatorIds: readonly string[],
  ): Promise<void> {
    if (operatorIds.length === 0) {
      return;
    }
    await tx
      .delete(basketOperators)
      .where(
        and(
          eq(basketOperators.basketId, basketId),
          inArray(basketOperators.operatorId, [...operatorIds]),
        ),
      );
  }

  async activeWaveIds(tx: DbExecutor, basketId: string): Promise<string[]> {
    const rows = await tx
      .select({ id: waves.id })
      .from(waves)
      .where(
        and(eq(waves.basketId, basketId), eq(waves.status, WaveStatus.Active)),
      )
      .orderBy(asc(waves.startsAt))
      .for('update');
    return rows.map((row) => row.id);
  }

  /** Незавершённые задания волны: свободные и назначенные — для сравнения «до» и «после». */
  openTasks(tx: DbExecutor, waveId: string): Promise<BasketTask[]> {
    return tx
      .select({
        id: tasks.id,
        regionId: tasks.regionId,
        status: tasks.status,
        operatorId: tasks.operatorId,
      })
      .from(tasks)
      .where(
        and(
          eq(tasks.waveId, waveId),
          notInArray(tasks.status, [
            MarketStatus.Collected,
            MarketStatus.Approved,
            MarketStatus.NotCollected,
          ]),
        ),
      )
      .orderBy(asc(tasks.id))
      .for('update');
  }

  /** «Не начатые» задания, полученные от корзины, снова становятся свободными. */
  async releaseShared(tx: DbExecutor, waveId: string): Promise<void> {
    await tx
      .update(tasks)
      .set({ operatorId: null, assignmentKind: null })
      .where(
        and(
          eq(tasks.waveId, waveId),
          eq(tasks.status, MarketStatus.NotStarted),
          eq(tasks.assignmentKind, AssignmentKind.Basket),
        ),
      );
  }
}
