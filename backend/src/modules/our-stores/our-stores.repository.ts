import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, ilike, or, type SQL, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  chains,
  cities,
  ourStorePrices,
  ourStores,
  regions,
  stores,
} from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import { LOCALIZED_PLACE_COLUMNS } from '../locations/shared/localized-names';
import { likePattern } from '../locations/shared/location-errors';
import {
  type RecordStatus,
  statusCondition,
} from '../locations/shared/record-status';

const PAIRED = sql`(select count(*)::int from ${stores} where ${stores.ourStoreId} = ${ourStores.id} and ${stores.archivedAt} is null)`;

const OUR_STORE_COLUMNS = {
  id: ourStores.id,
  code: ourStores.code,
  name: ourStores.name,
  cityId: ourStores.cityId,
  cityNameRu: cities.nameRu,
  regionId: cities.regionId,
  regionNameRu: regions.nameRu,
  ...LOCALIZED_PLACE_COLUMNS,
  address: ourStores.address,
  archivedAt: ourStores.archivedAt,
  pairedStoresCount: sql<number>`${PAIRED}`,
  pricesCount: sql<number>`(select count(*)::int from ${ourStorePrices} where ${ourStorePrices.ourStoreId} = ${ourStores.id})`,
};

export type OurStoreRow = NonNullable<
  Awaited<ReturnType<OurStoresRepository['find']>>
>;

export interface OurStoreListFilter {
  scope: RegionScope;
  regionId?: string;
  cityId?: string;
  hasPairs?: boolean;
  search?: string;
  status: RecordStatus;
  limit: number;
  offset: number;
}

export interface OurStoreValues {
  code: string;
  name: string;
  cityId: string;
  address: string | null;
  updatedBy: string;
}

/** Наши магазины Korzinka (BE-2.13): справочник, пары и счётчики. */
@Injectable()
export class OurStoresRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(filter: OurStoreListFilter) {
    const where = and(
      filter.scope.whereRegion(cities.regionId),
      statusCondition(ourStores.archivedAt, filter.status),
      filter.regionId === undefined
        ? undefined
        : eq(cities.regionId, filter.regionId),
      filter.cityId === undefined
        ? undefined
        : eq(ourStores.cityId, filter.cityId),
      filter.hasPairs === undefined
        ? undefined
        : sql`(${PAIRED} > 0) = ${filter.hasPairs}`,
      filter.search === undefined ? undefined : this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.select(where).limit(filter.limit).offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(ourStores)
        .innerJoin(cities, eq(cities.id, ourStores.cityId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(id: string, executor: DbExecutor = this.db) {
    const [row] = await this.select(eq(ourStores.id, id), executor);
    return row;
  }

  async findCity(id: string) {
    const [row] = await this.db
      .select({
        id: cities.id,
        regionId: cities.regionId,
        archivedAt: cities.archivedAt,
      })
      .from(cities)
      .where(eq(cities.id, id));
    return row;
  }

  /** Действующие парные маркеты с регионом (для карточки и проверки смены города). */
  pairedStores(ourStoreId: string, executor: DbExecutor = this.db) {
    return executor
      .select({
        id: stores.id,
        name: stores.name,
        chainName: chains.name,
        kind: chains.kind,
        regionId: cities.regionId,
      })
      .from(stores)
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(
        and(
          eq(stores.ourStoreId, ourStoreId),
          sql`${stores.archivedAt} is null`,
        ),
      )
      .orderBy(asc(chains.name), asc(stores.name));
  }

  async insert(values: OurStoreValues, executor: DbExecutor): Promise<string> {
    const [row] = await executor
      .insert(ourStores)
      .values(values)
      .returning({ id: ourStores.id });
    if (!row) {
      throw new Error('Our store insert returned no row');
    }
    return row.id;
  }

  async update(
    id: string,
    values: Partial<OurStoreValues>,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(ourStores).set(values).where(eq(ourStores.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(ourStores)
      .set({ archivedAt, updatedBy })
      .where(eq(ourStores.id, id));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private search(search: string): SQL | undefined {
    const pattern = likePattern(search);
    return or(ilike(ourStores.code, pattern), ilike(ourStores.name, pattern));
  }

  private select(condition: SQL | undefined, executor: DbExecutor = this.db) {
    return executor
      .select(OUR_STORE_COLUMNS)
      .from(ourStores)
      .innerJoin(cities, eq(cities.id, ourStores.cityId))
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .where(condition)
      .orderBy(asc(regions.sortOrder), asc(ourStores.code));
  }
}
