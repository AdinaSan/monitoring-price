import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, notExists, sql } from 'drizzle-orm';
import {
  AssignmentKind,
  ReserveMode,
  RowAvailability,
  StoreRole,
  WaveStatus,
} from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  basketStores,
  cities,
  storeAssignments,
  stores,
  taskRows,
  tasks,
  users,
  waveCompetitors,
  waves,
} from '../../database/schema';
import { eligibleOperator } from './eligible-operator';

export interface PrimaryTask {
  id: string;
  waveId: string;
  regionId: string;
  basketId: string;
  chainId: string;
}

export interface ReserveStore {
  storeId: string;
  operatorId: string | null;
}

/** Данные для заданий резервных маркетов (BE-2.18). */
@Injectable()
export class ReserveTasksRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Задание основного маркета в действующей волне; иначе undefined. */
  async primaryTask(
    tx: DbExecutor,
    taskId: string,
  ): Promise<PrimaryTask | undefined> {
    const [row] = await tx
      .select({
        id: tasks.id,
        waveId: tasks.waveId,
        regionId: tasks.regionId,
        basketId: waves.basketId,
        chainId: stores.chainId,
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(
        and(
          eq(tasks.id, taskId),
          eq(stores.role, StoreRole.Primary),
          eq(waves.status, WaveStatus.Active),
        ),
      )
      .for('update', { of: waves });
    return row;
  }

  /**
   * Резервные маркеты той же сети и региона в режиме «только недостающие», привязанные
   * к корзине, с сетью среди конкурентов волны и ещё без задания в ней.
   */
  reserveStores(tx: DbExecutor, primary: PrimaryTask): Promise<ReserveStore[]> {
    return tx
      .select({ storeId: stores.id, operatorId: users.id })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .innerJoin(
        basketStores,
        and(
          eq(basketStores.storeId, stores.id),
          eq(basketStores.basketId, primary.basketId),
        ),
      )
      .innerJoin(
        waveCompetitors,
        and(
          eq(waveCompetitors.waveId, primary.waveId),
          eq(waveCompetitors.chainId, stores.chainId),
        ),
      )
      .leftJoin(
        storeAssignments,
        and(
          eq(storeAssignments.storeId, stores.id),
          isNull(storeAssignments.archivedAt),
        ),
      )
      .leftJoin(users, eligibleOperator(tx))
      .where(
        and(
          eq(stores.chainId, primary.chainId),
          eq(cities.regionId, primary.regionId),
          eq(stores.role, StoreRole.Reserve),
          eq(stores.reserveMode, ReserveMode.MissingOnly),
          isNull(stores.archivedAt),
          notExists(
            tx
              .select({ one: sql`1` })
              .from(tasks)
              .where(
                and(
                  eq(tasks.waveId, primary.waveId),
                  eq(tasks.storeId, stores.id),
                ),
              ),
          ),
        ),
      );
  }

  /** SKU, которых не нашли у основного («Нет в наличии»). */
  missingItems(tx: DbExecutor, primaryTaskId: string) {
    return tx
      .select({ basketItemId: taskRows.basketItemId, skuId: taskRows.skuId })
      .from(taskRows)
      .where(
        and(
          eq(taskRows.taskId, primaryTaskId),
          eq(taskRows.availability, RowAvailability.OutOfStock),
        ),
      );
  }

  async createTask(
    tx: DbExecutor,
    primary: PrimaryTask,
    reserve: ReserveStore,
    items: readonly { basketItemId: string; skuId: string }[],
  ): Promise<string> {
    const [task] = await tx
      .insert(tasks)
      .values({
        waveId: primary.waveId,
        storeId: reserve.storeId,
        regionId: primary.regionId,
        operatorId: reserve.operatorId,
        assignmentKind:
          reserve.operatorId === null ? null : AssignmentKind.Permanent,
      })
      .returning({ id: tasks.id });
    if (task === undefined) throw new Error('Reserve task was not created');
    await tx.insert(taskRows).values(
      items.map((item) => ({
        taskId: task.id,
        basketItemId: item.basketItemId,
        skuId: item.skuId,
        storeId: reserve.storeId,
      })),
    );
    return task.id;
  }
}
