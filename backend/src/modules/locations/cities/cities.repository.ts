import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, ilike, or, type SQL, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import { cities, ourStores, regions, stores } from '../../../database/schema';
import type { RegionScope } from '../../access/region-scope';
import { likePattern } from '../shared/location-errors';
import { type RecordStatus, statusCondition } from '../shared/record-status';

const CITY_COLUMNS = {
  id: cities.id,
  regionId: cities.regionId,
  regionNameRu: regions.nameRu,
  nameRu: cities.nameRu,
  nameUz: cities.nameUz,
  nameEn: cities.nameEn,
  archivedAt: cities.archivedAt,
  storesCount: sql<number>`(select count(*)::int from ${stores} where ${stores.cityId} = ${cities.id} and ${stores.archivedAt} is null)`,
  ourStoresCount: sql<number>`(select count(*)::int from ${ourStores} where ${ourStores.cityId} = ${cities.id} and ${ourStores.archivedAt} is null)`,
};

export type CityRow = NonNullable<
  Awaited<ReturnType<CitiesRepository['find']>>
>;

export interface CityListFilter {
  scope: RegionScope;
  regionId?: string;
  search?: string;
  status: RecordStatus;
  limit: number;
  offset: number;
}

export interface CityValues {
  regionId: string;
  nameRu: string;
  nameUz: string | null;
  nameEn: string | null;
  updatedBy: string;
}

@Injectable()
export class CitiesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(filter: CityListFilter) {
    const where = and(
      filter.scope.whereRegion(cities.regionId),
      statusCondition(cities.archivedAt, filter.status),
      filter.regionId === undefined
        ? undefined
        : eq(cities.regionId, filter.regionId),
      filter.search === undefined ? undefined : this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.select(where).limit(filter.limit).offset(filter.offset),
      this.db.select({ value: count() }).from(cities).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(id: string, executor: DbExecutor = this.db) {
    const [row] = await this.select(eq(cities.id, id), executor);
    return row;
  }

  async findRegion(id: string) {
    const [row] = await this.db
      .select({ id: regions.id, archivedAt: regions.archivedAt })
      .from(regions)
      .where(eq(regions.id, id));
    return row;
  }

  async insert(values: CityValues, executor: DbExecutor): Promise<string> {
    const [row] = await executor
      .insert(cities)
      .values(values)
      .returning({ id: cities.id });
    if (!row) {
      throw new Error('City insert returned no row');
    }
    return row.id;
  }

  async update(
    id: string,
    values: Partial<CityValues>,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(cities).set(values).where(eq(cities.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(cities)
      .set({ archivedAt, updatedBy })
      .where(eq(cities.id, id));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private search(search: string): SQL | undefined {
    const pattern = likePattern(search);
    return or(
      ilike(cities.nameRu, pattern),
      ilike(cities.nameUz, pattern),
      ilike(cities.nameEn, pattern),
    );
  }

  private select(condition: SQL | undefined, executor: DbExecutor = this.db) {
    return executor
      .select(CITY_COLUMNS)
      .from(cities)
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .where(condition)
      .orderBy(asc(regions.sortOrder), asc(cities.nameRu), asc(cities.id));
  }
}
