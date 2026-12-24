import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { type ChainKind, StoreRole } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { chains, cities, regions, stores } from '../../../database/schema';
import type { RegionScope } from '../../access/region-scope';
import { likePattern } from '../shared/location-errors';
import { RecordStatus, statusCondition } from '../shared/record-status';
import { COMPETITOR_STORES_LIMIT } from './dto/competitor.dto';

export interface CompetitorFilter {
  readonly scope: RegionScope;
  readonly regionId?: string;
  readonly kind?: ChainKind;
  readonly hasPair?: boolean;
  readonly search?: string;
  readonly status: RecordStatus;
}

/** Маркеты конкурента под фильтрами: сколько всего и какие попали в ответ. */
export interface CompetitorStoreIds {
  readonly matched: number;
  readonly ids: string[];
}

/** Экран «Конкуренты»: страница конкурентов и id их маркетов под фильтрами. */
@Injectable()
export class CompetitorsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async page(filter: CompetitorFilter, limit: number, offset: number) {
    const where = this.chainCondition(filter);
    const [rows, [total]] = await Promise.all([
      this.db
        .select({ id: chains.id })
        .from(chains)
        .where(where)
        .orderBy(asc(chains.kind), asc(chains.name), asc(chains.id))
        .limit(limit)
        .offset(offset),
      this.db.select({ value: count() }).from(chains).where(where),
    ]);
    return { ids: rows.map((row) => row.id), total: total?.value ?? 0 };
  }

  /** Первые `COMPETITOR_STORES_LIMIT` маркетов каждого конкурента страницы. */
  async storeIds(
    filter: CompetitorFilter,
    chainIds: readonly string[],
  ): Promise<Map<string, CompetitorStoreIds>> {
    const ranked = this.db
      .select({
        id: stores.id,
        chainId: stores.chainId,
        rank: sql<number>`(row_number() over (partition by ${stores.chainId} order by ${regions.sortOrder}, ${stores.name}, ${stores.id}))::int`.as(
          'rank',
        ),
        matched:
          sql<number>`(count(*) over (partition by ${stores.chainId}))::int`.as(
            'matched',
          ),
      })
      .from(stores)
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .where(
        and(
          inArray(stores.chainId, [...chainIds]),
          this.storeCondition(filter),
        ),
      )
      .as('ranked');
    const rows = await this.db
      .select()
      .from(ranked)
      .where(lte(ranked.rank, COMPETITOR_STORES_LIMIT));
    const byChain = new Map<string, CompetitorStoreIds>();
    for (const row of rows) {
      const entry = byChain.get(row.chainId) ?? {
        matched: row.matched,
        ids: [],
      };
      entry.ids.push(row.id);
      byChain.set(row.chainId, entry);
    }
    return byChain;
  }

  /** Регионы с действующими основными маркетами — без фильтров экрана, в зоне видимости. */
  primaryRegions(scope: RegionScope, chainIds: readonly string[]) {
    return this.db
      .select({
        chainId: stores.chainId,
        regionId: regions.id,
        nameRu: regions.nameRu,
        nameUz: regions.nameUz,
        nameEn: regions.nameEn,
        storesCount: count(),
      })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .where(
        and(
          inArray(stores.chainId, [...chainIds]),
          eq(stores.role, StoreRole.Primary),
          isNull(stores.archivedAt),
          scope.whereRegion(cities.regionId),
        ),
      )
      .groupBy(stores.chainId, regions.id)
      .orderBy(asc(regions.sortOrder), asc(regions.id));
  }

  private chainCondition(filter: CompetitorFilter): SQL | undefined {
    const matchingStores = this.db
      .select({ id: stores.id })
      .from(stores)
      .innerJoin(cities, eq(cities.id, stores.cityId))
      .where(and(eq(stores.chainId, chains.id), this.storeCondition(filter)));
    const byStoreOnly =
      filter.regionId !== undefined || filter.hasPair !== undefined;
    return and(
      filter.status === RecordStatus.Active
        ? isNull(chains.archivedAt)
        : undefined,
      filter.kind === undefined ? undefined : eq(chains.kind, filter.kind),
      byStoreOnly
        ? exists(matchingStores)
        : or(exists(matchingStores), this.chainItself(filter)),
    );
  }

  /** Конкурент подходит сам, даже если маркетов под фильтры нет. */
  private chainItself(filter: CompetitorFilter): SQL | undefined {
    const status = statusCondition(chains.archivedAt, filter.status);
    return and(
      status ?? sql`true`,
      filter.search === undefined
        ? undefined
        : ilike(chains.name, likePattern(filter.search)),
    );
  }

  /** Условие на маркет; в запросе должны быть `chains` и `cities`. */
  private storeCondition(filter: CompetitorFilter): SQL | undefined {
    const pattern =
      filter.search === undefined ? null : likePattern(filter.search);
    return and(
      filter.scope.whereRegion(cities.regionId),
      statusCondition(stores.archivedAt, filter.status),
      filter.regionId === undefined
        ? undefined
        : eq(cities.regionId, filter.regionId),
      filter.hasPair === undefined
        ? undefined
        : filter.hasPair
          ? isNotNull(stores.ourStoreId)
          : isNull(stores.ourStoreId),
      pattern === null
        ? undefined
        : or(
            ilike(chains.name, pattern),
            ilike(stores.name, pattern),
            ilike(stores.address, pattern),
          ),
    );
  }
}
