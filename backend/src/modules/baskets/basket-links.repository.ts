import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  exists,
  inArray,
  isNull,
  sql,
  type SQL,
} from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { insertSelect } from '../../database/insert-select';
import {
  basketCompetitors,
  basketStores,
  chains,
  cities,
  regions,
  storeAssignments,
  stores,
  users,
} from '../../database/schema';
import { eligibleOperator } from '../tasks/eligible-operator';

export interface StoreFilter {
  storeIds?: readonly string[];
  chainId?: string;
  regionId?: string;
}

/** Конкуренты корзины и привязка корзины к маркетам (BE-2.06). */
@Injectable()
export class BasketLinksRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  competitors(basketId: string) {
    const boundStores = this.db
      .select({ value: count() })
      .from(basketStores)
      .innerJoin(stores, eq(stores.id, basketStores.storeId))
      .where(
        and(eq(basketStores.basketId, basketId), eq(stores.chainId, chains.id)),
      );
    return this.db
      .select({
        chain: chains,
        addedAt: basketCompetitors.createdAt,
        storesBound: sql<number>`(${boundStores})::int`,
      })
      .from(basketCompetitors)
      .innerJoin(chains, eq(chains.id, basketCompetitors.chainId))
      .where(eq(basketCompetitors.basketId, basketId))
      .orderBy(asc(chains.name));
  }

  async isActiveChain(chainId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: chains.id })
      .from(chains)
      .where(and(eq(chains.id, chainId), isNull(chains.archivedAt)));
    return row !== undefined;
  }

  /** true — конкурент добавлен, false — уже был. */
  async addCompetitor(
    tx: DbExecutor,
    basketId: string,
    chainId: string,
    actorId: string,
  ): Promise<boolean> {
    const rows = await tx
      .insert(basketCompetitors)
      .values({ basketId, chainId, createdBy: actorId })
      .onConflictDoNothing()
      .returning({ chainId: basketCompetitors.chainId });
    return rows.length > 0;
  }

  /** true — конкурент снят, false — его не было. */
  async removeCompetitor(
    tx: DbExecutor,
    basketId: string,
    chainId: string,
  ): Promise<boolean> {
    const rows = await tx
      .delete(basketCompetitors)
      .where(
        and(
          eq(basketCompetitors.basketId, basketId),
          eq(basketCompetitors.chainId, chainId),
        ),
      )
      .returning({ chainId: basketCompetitors.chainId });
    return rows.length > 0;
  }

  async listStores(
    basketId: string,
    filter: StoreFilter,
    limit: number,
    offset: number,
  ) {
    const where = and(
      eq(basketStores.basketId, basketId),
      this.storeConditions(filter),
    );
    const isCompetitor = exists(
      this.db
        .select({ chainId: basketCompetitors.chainId })
        .from(basketCompetitors)
        .where(
          and(
            eq(basketCompetitors.basketId, basketId),
            eq(basketCompetitors.chainId, stores.chainId),
          ),
        ),
    );
    const base = () =>
      this.db
        .select({ value: count() })
        .from(basketStores)
        .innerJoin(stores, eq(stores.id, basketStores.storeId))
        .innerJoin(cities, eq(cities.id, stores.cityId));
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          store: stores,
          boundAt: basketStores.createdAt,
          chain: chains,
          cityName: cities.nameRu,
          region: regions,
          isCompetitor: sql<boolean>`${isCompetitor}`,
          pinned: { id: users.id, fullName: users.fullName },
        })
        .from(basketStores)
        .innerJoin(stores, eq(stores.id, basketStores.storeId))
        .innerJoin(chains, eq(chains.id, stores.chainId))
        .innerJoin(cities, eq(cities.id, stores.cityId))
        .innerJoin(regions, eq(regions.id, cities.regionId))
        .leftJoin(
          storeAssignments,
          and(
            eq(storeAssignments.storeId, stores.id),
            isNull(storeAssignments.archivedAt),
          ),
        )
        .leftJoin(users, eligibleOperator(this.db))
        .where(where)
        .orderBy(asc(chains.name), asc(stores.name), asc(stores.id))
        .limit(limit)
        .offset(offset),
      base().where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  /** Неархивные маркеты из списка, которые существуют (для проверки id). */
  async existingStoreIds(storeIds: readonly string[]): Promise<string[]> {
    const rows = await this.db
      .select({ id: stores.id })
      .from(stores)
      .where(and(inArray(stores.id, [...storeIds]), isNull(stores.archivedAt)));
    return rows.map((row) => row.id);
  }

  /** Сети и базары перечисленных маркетов. */
  async chainIdsOfStores(storeIds: readonly string[]): Promise<string[]> {
    if (storeIds.length === 0) return [];
    const rows = await this.db
      .selectDistinct({ chainId: stores.chainId })
      .from(stores)
      .where(inArray(stores.id, [...storeIds]));
    return rows.map((row) => row.chainId);
  }

  /** Привязывает неархивные маркеты по фильтру; возвращает число новых привязок. */
  async bindStores(
    tx: DbExecutor,
    basketId: string,
    filter: StoreFilter,
    actorId: string,
  ): Promise<number> {
    const before = await this.countStores(basketId, tx);
    const source = tx
      .select({
        basketId: sql`${basketId}::uuid`.as('basket_id'),
        storeId: stores.id,
        createdBy: sql`${actorId}::uuid`.as('created_by'),
      })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(and(isNull(stores.archivedAt), this.storeConditions(filter)));
    await tx.execute(
      sql`${insertSelect(basketStores, [basketStores.basketId, basketStores.storeId, basketStores.createdBy], source)} on conflict do nothing`,
    );
    return (await this.countStores(basketId, tx)) - before;
  }

  /** Отвязывает маркеты по фильтру (в т.ч. архивные); возвращает число снятых привязок. */
  async unbindStores(
    tx: DbExecutor,
    basketId: string,
    filter: StoreFilter,
  ): Promise<number> {
    const matching = tx
      .select({ id: stores.id })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(this.storeConditions(filter));
    const rows = await tx
      .delete(basketStores)
      .where(
        and(
          eq(basketStores.basketId, basketId),
          inArray(basketStores.storeId, matching),
        ),
      )
      .returning({ storeId: basketStores.storeId });
    return rows.length;
  }

  async countStores(
    basketId: string,
    executor: DbExecutor = this.db,
  ): Promise<number> {
    const [row] = await executor
      .select({ value: count() })
      .from(basketStores)
      .where(eq(basketStores.basketId, basketId));
    return row?.value ?? 0;
  }

  private storeConditions(filter: StoreFilter): SQL | undefined {
    return and(
      filter.storeIds === undefined
        ? undefined
        : inArray(stores.id, [...filter.storeIds]),
      filter.chainId === undefined
        ? undefined
        : eq(stores.chainId, filter.chainId),
      filter.regionId === undefined
        ? undefined
        : eq(cities.regionId, filter.regionId),
    );
  }
}
