import { and, asc, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { DbExecutor } from '../../database/database.types';
import {
  basketCompetitors,
  basketStores,
  chains,
  stores,
} from '../../database/schema';
import { collectedFromStart } from '../tasks/collected-from-start';

/** Сеть, маркеты которой привязаны к корзине, но в волну не попадут: её нет в конкурентах. */
export interface UncollectedChain {
  id: string;
  name: string;
  storesCount: number;
}

export interface BasketCoverage {
  /** Маркетов, которые получат задание в начале волны. 0 — волна не создастся. */
  collectableStores: number;
  uncollectedChains: UncollectedChain[];
}

export const EMPTY_COVERAGE: BasketCoverage = {
  collectableStores: 0,
  uncollectedChains: [],
};

/**
 * Какие привязанные маркеты дадут задания — по тем же правилам, что у TaskGenerator: маркет и
 * сеть действуют, сеть есть в конкурентах корзины. Один запрос на все корзины (или перечисленные);
 * корзины без маркетов в результат не попадают (`EMPTY_COVERAGE`).
 */
export async function basketCoverage(
  executor: DbExecutor,
  basketIds?: readonly string[],
): Promise<Map<string, BasketCoverage>> {
  const isCompetitor = sql<boolean>`${basketCompetitors.chainId} is not null`;
  const rows = await executor
    .select({
      basketId: basketStores.basketId,
      chainId: chains.id,
      chainName: chains.name,
      isCompetitor,
      storesCount: count(),
      collectable: sql<number>`count(*) filter (where ${collectedFromStart})`
        .mapWith(Number)
        .as('collectable'),
    })
    .from(basketStores)
    .innerJoin(
      stores,
      and(eq(stores.id, basketStores.storeId), isNull(stores.archivedAt)),
    )
    .innerJoin(
      chains,
      and(eq(chains.id, stores.chainId), isNull(chains.archivedAt)),
    )
    .leftJoin(
      basketCompetitors,
      and(
        eq(basketCompetitors.basketId, basketStores.basketId),
        eq(basketCompetitors.chainId, stores.chainId),
      ),
    )
    .where(
      basketIds === undefined
        ? undefined
        : inArray(basketStores.basketId, [...basketIds]),
    )
    .groupBy(
      basketStores.basketId,
      chains.id,
      chains.name,
      basketCompetitors.chainId,
    )
    .orderBy(asc(chains.name), asc(chains.id));
  return new Map(
    [...Map.groupBy(rows, (row) => row.basketId)].map(([basketId, found]) => [
      basketId,
      {
        collectableStores: found
          .filter((row) => row.isCompetitor)
          .reduce((sum, row) => sum + row.collectable, 0),
        uncollectedChains: found
          .filter((row) => !row.isCompetitor)
          .map(({ chainId, chainName, storesCount }) => ({
            id: chainId,
            name: chainName,
            storesCount,
          })),
      },
    ]),
  );
}
