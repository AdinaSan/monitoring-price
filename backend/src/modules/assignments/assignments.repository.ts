import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { AssignmentKind, MarketStatus, WaveStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  chains,
  cities,
  regions,
  storeAssignments,
  stores,
  tasks,
  userRegions,
  users,
  waves,
} from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import { TAKEABLE_STATUSES } from '../locks/locks.constants';

export type UserRow = typeof users.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;

export interface AssignmentListFilter {
  regionId?: string;
  operatorId?: string;
  chainId?: string;
  scope: RegionScope;
  limit: number;
  offset: number;
}

/** Задание, которое получило другого оператора. */
export interface ReassignedTask {
  id: string;
  waveId: string;
}

/** Постоянные закрепления и разовые назначения на задания (BE-2.09). */
@Injectable()
export class AssignmentsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async list(filter: AssignmentListFilter) {
    const where = and(
      isNull(storeAssignments.archivedAt),
      filter.scope.whereRegion(cities.regionId),
      filter.regionId === undefined
        ? undefined
        : eq(cities.regionId, filter.regionId),
      filter.operatorId === undefined
        ? undefined
        : eq(storeAssignments.operatorId, filter.operatorId),
      filter.chainId === undefined
        ? undefined
        : eq(stores.chainId, filter.chainId),
    );
    const [rows, [total]] = await Promise.all([
      this.assignmentQuery()
        .where(where)
        .orderBy(asc(regions.sortOrder), asc(chains.name), asc(stores.name))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(storeAssignments)
        .innerJoin(stores, eq(stores.id, storeAssignments.storeId))
        .innerJoin(cities, eq(cities.id, stores.cityId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async findActive(storeId: string, executor: DbExecutor = this.db) {
    const [row] = await this.assignmentQuery(executor).where(
      and(
        eq(storeAssignments.storeId, storeId),
        isNull(storeAssignments.archivedAt),
      ),
    );
    return row;
  }

  /** Маркет с регионом; строка маркета блокируется — закрепления одного маркета идут по очереди. */
  async lockStore(tx: DbExecutor, storeId: string) {
    const [row] = await tx
      .select({
        id: stores.id,
        archivedAt: stores.archivedAt,
        regionId: cities.regionId,
      })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(eq(stores.id, storeId))
      .for('update', { of: stores });
    return row;
  }

  async operator(
    operatorId: string,
  ): Promise<{ user: UserRow; regionIds: string[] } | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, operatorId));
    if (user === undefined) {
      return undefined;
    }
    const regionRows = await this.db
      .select({ regionId: userRegions.regionId })
      .from(userRegions)
      .where(eq(userRegions.userId, operatorId));
    return { user, regionIds: regionRows.map((row) => row.regionId) };
  }

  async archiveActive(
    tx: DbExecutor,
    storeId: string,
    at: Date,
    actorId: string,
  ) {
    return tx
      .update(storeAssignments)
      .set({ archivedAt: at, updatedBy: actorId })
      .where(
        and(
          eq(storeAssignments.storeId, storeId),
          isNull(storeAssignments.archivedAt),
        ),
      )
      .returning({
        id: storeAssignments.id,
        operatorId: storeAssignments.operatorId,
      });
  }

  async insert(
    tx: DbExecutor,
    storeId: string,
    operatorId: string,
    actorId: string,
  ): Promise<string> {
    const [row] = await tx
      .insert(storeAssignments)
      .values({ storeId, operatorId, createdBy: actorId, updatedBy: actorId })
      .returning({ id: storeAssignments.id });
    if (row === undefined) {
      throw new Error('Store assignment insert returned no row');
    }
    return row.id;
  }

  /**
   * Переносит постоянное закрепление на задания маркета в активных волнах: «Не начатые» —
   * свободные, назначенные постоянно и от корзины (разовые назначения не трогаются), а также начатые, но
   * свободные (прежний оператор в архиве).
   * Возвращает задания, у которых оператор действительно сменился.
   */
  async applyToActiveWaves(
    tx: DbExecutor,
    storeId: string,
    operatorId: string | null,
  ): Promise<ReassignedTask[]> {
    const activeWaves = tx
      .select({ id: waves.id })
      .from(waves)
      .where(eq(waves.status, WaveStatus.Active));
    return tx
      .update(tasks)
      .set({
        operatorId,
        assignmentKind: operatorId === null ? null : AssignmentKind.Permanent,
      })
      .where(
        and(
          eq(tasks.storeId, storeId),
          sql`${tasks.operatorId} is distinct from ${operatorId}`,
          or(
            eq(tasks.status, MarketStatus.NotStarted),
            and(
              isNull(tasks.operatorId),
              inArray(tasks.status, [...TAKEABLE_STATUSES]),
            ),
          ),
          inArray(tasks.waveId, activeWaves),
          or(
            isNull(tasks.assignmentKind),
            inArray(tasks.assignmentKind, [
              AssignmentKind.Permanent,
              AssignmentKind.Basket,
            ]),
          ),
        ),
      )
      .returning({ id: tasks.id, waveId: tasks.waveId });
  }

  async lockTask(tx: DbExecutor, taskId: string) {
    const [row] = await tx
      .select({ task: tasks, waveStatus: waves.status })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .where(eq(tasks.id, taskId))
      .for('update', { of: tasks });
    return row;
  }

  async setTaskOperator(
    tx: DbExecutor,
    taskId: string,
    operatorId: string | null,
    actorId: string,
  ): Promise<TaskRow> {
    const [row] = await tx
      .update(tasks)
      .set({
        operatorId,
        assignmentKind: operatorId === null ? null : AssignmentKind.OneTime,
        updatedBy: actorId,
        version: sql`${tasks.version} + 1`,
      })
      .where(eq(tasks.id, taskId))
      .returning();
    if (row === undefined) {
      throw new Error('Task update returned no row');
    }
    return row;
  }

  async operatorName(operatorId: string | null): Promise<string | null> {
    if (operatorId === null) {
      return null;
    }
    const [row] = await this.db
      .select({ name: users.fullName })
      .from(users)
      .where(eq(users.id, operatorId));
    return row?.name ?? null;
  }

  private assignmentQuery(executor: DbExecutor = this.db) {
    return executor
      .select({
        assignment: storeAssignments,
        store: stores,
        chain: chains,
        region: regions,
        operator: {
          id: users.id,
          fullName: users.fullName,
          status: users.status,
        },
      })
      .from(storeAssignments)
      .innerJoin(stores, eq(stores.id, storeAssignments.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .innerJoin(users, eq(users.id, storeAssignments.operatorId));
  }
}

export type AssignmentRow = NonNullable<
  Awaited<ReturnType<AssignmentsRepository['findActive']>>
>;
