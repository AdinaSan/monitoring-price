import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, max, type SQL, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { regions, userRegions, users } from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import {
  type RecordStatus,
  statusCondition,
} from '../locations/shared/record-status';

/*
 * Счётчики — коррелированные подзапросы с литеральными именами: Drizzle в запросе по одной
 * таблице убирает квалификацию колонок (`id` вместо `regions.id`), и подзапрос привязался бы не к той таблице.
 */
const REGION_COLUMNS = {
  id: regions.id,
  code: regions.code,
  nameRu: regions.nameRu,
  nameUz: regions.nameUz,
  nameEn: regions.nameEn,
  sortOrder: regions.sortOrder,
  archivedAt: regions.archivedAt,
  storesCount: sql<number>`(select count(*)::int from stores s inner join cities c on c.id = s.city_id where c.region_id = "regions"."id" and s.archived_at is null)`,
  citiesCount: sql<number>`(select count(*)::int from cities c where c.region_id = "regions"."id" and c.archived_at is null)`,
  ourStoresCount: sql<number>`(select count(*)::int from our_stores o inner join cities c on c.id = o.city_id where c.region_id = "regions"."id" and o.archived_at is null)`,
};

export type RegionAdminRow = Awaited<
  ReturnType<RegionsAdminRepository['findAll']>
>[number];

export interface RegionValues {
  code: string;
  nameRu: string;
  nameUz: string;
  nameEn: string;
  sortOrder: number;
  updatedBy: string;
}

/** Справочник регионов для настроек: счётчики и запись (BE-2.01). */
@Injectable()
export class RegionsAdminRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  findAll(scope: RegionScope, status: RecordStatus) {
    return this.select(
      and(
        scope.whereRegion(regions.id),
        statusCondition(regions.archivedAt, status),
      ),
    );
  }

  async findById(id: string, executor: DbExecutor = this.db) {
    const [row] = await this.select(eq(regions.id, id), executor);
    return row;
  }

  async insert(values: RegionValues, executor: DbExecutor): Promise<string> {
    const [row] = await executor
      .insert(regions)
      .values(values)
      .returning({ id: regions.id });
    if (!row) {
      throw new Error('Region insert returned no row');
    }
    return row.id;
  }

  /** Новый регион сразу виден сотрудникам с «Все регионы» (`users.all_regions`). */
  async assignToAllRegionsUsers(
    regionId: string,
    actorId: string,
    executor: DbExecutor,
  ): Promise<void> {
    const holders = await executor
      .select({ id: users.id })
      .from(users)
      .where(eq(users.allRegions, true));
    if (holders.length === 0) return;
    await executor
      .insert(userRegions)
      .values(
        holders.map((user) => ({
          userId: user.id,
          regionId,
          createdBy: actorId,
        })),
      )
      .onConflictDoNothing();
  }

  async update(
    id: string,
    values: Partial<RegionValues>,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(regions).set(values).where(eq(regions.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(regions)
      .set({ archivedAt, updatedBy })
      .where(eq(regions.id, id));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async nextSortOrder(): Promise<number> {
    const [row] = await this.db
      .select({ value: max(regions.sortOrder) })
      .from(regions);
    return (row?.value ?? 0) + 1;
  }

  /** Действующие маркеты и наши магазины региона — мешают архивации. */
  async activeDependents(
    regionId: string,
    executor: DbExecutor = this.db,
  ): Promise<{ stores: number; ourStores: number }> {
    const [row] = await executor
      .select({
        stores: REGION_COLUMNS.storesCount,
        ourStores: REGION_COLUMNS.ourStoresCount,
      })
      .from(regions)
      .where(eq(regions.id, regionId));
    return { stores: row?.stores ?? 0, ourStores: row?.ourStores ?? 0 };
  }

  private select(condition: SQL | undefined, executor: DbExecutor = this.db) {
    return executor
      .select(REGION_COLUMNS)
      .from(regions)
      .where(condition)
      .orderBy(asc(regions.sortOrder), asc(regions.nameRu));
  }
}
