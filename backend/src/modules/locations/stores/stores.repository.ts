import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { type ChainKind, ReserveMode, StoreRole } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import {
  basketStores,
  baskets,
  chains,
  cities,
  ourStores,
  regions,
  stores,
} from '../../../database/schema';
import type { RegionScope } from '../../access/region-scope';
import { likePattern } from '../shared/location-errors';
import { type RecordStatus, statusCondition } from '../shared/record-status';

const STORE_COLUMNS = {
  id: stores.id,
  chainId: stores.chainId,
  chainName: chains.name,
  kind: chains.kind,
  cityId: stores.cityId,
  cityNameRu: cities.nameRu,
  regionId: cities.regionId,
  regionNameRu: regions.nameRu,
  name: stores.name,
  address: stores.address,
  ourStoreId: stores.ourStoreId,
  ourStoreCode: ourStores.code,
  ourStoreName: ourStores.name,
  role: stores.role,
  reserveMode: stores.reserveMode,
  archivedAt: stores.archivedAt,
  basketsCount: sql<number>`(select count(*)::int from ${basketStores} inner join ${baskets} on ${baskets.id} = ${basketStores.basketId} where ${basketStores.storeId} = ${stores.id} and ${baskets.archivedAt} is null)`,
};

export type StoreRow = NonNullable<
  Awaited<ReturnType<StoresRepository['find']>>
>;

export interface StoreListFilter {
  scope: RegionScope;
  regionId?: string;
  cityId?: string;
  chainId?: string;
  kind?: ChainKind;
  hasPair?: boolean;
  search?: string;
  status: RecordStatus;
  limit: number;
  offset: number;
}

export interface StoreValues {
  chainId: string;
  cityId: string;
  name: string;
  address: string | null;
  ourStoreId: string | null;
  role?: StoreRole;
  reserveMode?: ReserveMode | null;
  updatedBy: string;
}

/** Маркеты конкурентов и базары (BE-2.01). Регион маркета — через город. */
@Injectable()
export class StoresRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(filter: StoreListFilter) {
    const where = and(
      filter.scope.whereRegion(cities.regionId),
      statusCondition(stores.archivedAt, filter.status),
      filter.regionId === undefined
        ? undefined
        : eq(cities.regionId, filter.regionId),
      filter.cityId === undefined
        ? undefined
        : eq(stores.cityId, filter.cityId),
      filter.chainId === undefined
        ? undefined
        : eq(stores.chainId, filter.chainId),
      filter.kind === undefined ? undefined : eq(chains.kind, filter.kind),
      filter.hasPair === undefined
        ? undefined
        : filter.hasPair
          ? isNotNull(stores.ourStoreId)
          : isNull(stores.ourStoreId),
      filter.search === undefined ? undefined : this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.select(where).limit(filter.limit).offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(stores)
        .innerJoin(chains, eq(chains.id, stores.chainId))
        .innerJoin(cities, eq(cities.id, stores.cityId))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(id: string, executor: DbExecutor = this.db) {
    const [row] = await this.select(eq(stores.id, id), executor);
    return row;
  }

  /** Действующие корзины, привязанные к маркету (только чтение `basket_stores`). */
  boundBaskets(storeId: string) {
    return this.db
      .select({ id: baskets.id, code: baskets.code, name: baskets.name })
      .from(basketStores)
      .innerJoin(baskets, eq(baskets.id, basketStores.basketId))
      .where(and(eq(basketStores.storeId, storeId), isNull(baskets.archivedAt)))
      .orderBy(asc(baskets.code));
  }

  async findChain(id: string) {
    const [row] = await this.db
      .select({ id: chains.id, archivedAt: chains.archivedAt })
      .from(chains)
      .where(eq(chains.id, id));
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

  async findOurStore(id: string) {
    const [row] = await this.db
      .select({
        id: ourStores.id,
        regionId: cities.regionId,
        archivedAt: ourStores.archivedAt,
      })
      .from(ourStores)
      .innerJoin(cities, eq(cities.id, ourStores.cityId))
      .where(eq(ourStores.id, id));
    return row;
  }

  async insert(values: StoreValues, executor: DbExecutor): Promise<string> {
    const [row] = await executor
      .insert(stores)
      .values(values)
      .returning({ id: stores.id });
    if (!row) {
      throw new Error('Store insert returned no row');
    }
    return row.id;
  }

  async update(
    id: string,
    values: Partial<StoreValues>,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(stores).set(values).where(eq(stores.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(stores)
      .set({ archivedAt, updatedBy })
      .where(eq(stores.id, id));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private search(search: string): SQL | undefined {
    const pattern = likePattern(search);
    return or(
      ilike(stores.name, pattern),
      ilike(stores.address, pattern),
      ilike(chains.name, pattern),
    );
  }

  private select(condition: SQL | undefined, executor: DbExecutor = this.db) {
    return executor
      .select(STORE_COLUMNS)
      .from(stores)
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .leftJoin(ourStores, eq(ourStores.id, stores.ourStoreId))
      .where(condition)
      .orderBy(
        asc(regions.sortOrder),
        asc(chains.name),
        asc(stores.name),
        asc(stores.id),
      );
  }

  /** Другие действующие основные маркеты той же сети в регионе (BE-2.18). */
  async primaryPeers(
    store: { id: string; chainId: string; regionId: string },
    executor: DbExecutor,
  ): Promise<string[]> {
    const rows = await executor
      .select({ id: stores.id })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(
        and(
          eq(stores.chainId, store.chainId),
          eq(cities.regionId, store.regionId),
          eq(stores.role, StoreRole.Primary),
          isNull(stores.archivedAt),
          ne(stores.id, store.id),
        ),
      );
    return rows.map((row) => row.id);
  }

  /** Перевод основных маркетов в резервные (режим по умолчанию — только недостающие). */
  async demote(
    ids: readonly string[],
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    if (ids.length === 0) return;
    await executor
      .update(stores)
      .set({
        role: StoreRole.Reserve,
        reserveMode: ReserveMode.MissingOnly,
        updatedBy,
      })
      .where(inArray(stores.id, [...ids]));
  }
}
