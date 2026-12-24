import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  chains,
  cities,
  ourStores,
  regions,
  stores,
} from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import {
  CompetitorDirectory,
  type DirectoryCity,
  type DirectoryOurStore,
} from './domain/competitor-directory';

/** Справочники для сверки файла конкурентов; это сотни записей, поэтому читаются целиком. */
@Injectable()
export class CompetitorsImportRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async directory(
    scope: RegionScope,
    executor: DbExecutor = this.db,
  ): Promise<CompetitorDirectory> {
    const chainRows = await executor
      .select({
        id: chains.id,
        name: chains.name,
        kind: chains.kind,
        archivedAt: chains.archivedAt,
      })
      .from(chains);
    const storeRows = await executor
      .select({
        chainId: stores.chainId,
        cityId: stores.cityId,
        name: stores.name,
        archivedAt: stores.archivedAt,
      })
      .from(stores);
    return new CompetitorDirectory({
      chains: chainRows.map((row) => ({
        id: row.id,
        name: row.name,
        kind: row.kind,
        archived: row.archivedAt !== null,
      })),
      stores: storeRows.map((row) => ({
        chainId: row.chainId,
        cityId: row.cityId,
        name: row.name,
        archived: row.archivedAt !== null,
      })),
      cities: await this.activeCities(scope, executor),
      ourStores: await this.activeOurStores(scope, executor),
    });
  }

  activeCities(
    scope: RegionScope,
    executor: DbExecutor = this.db,
  ): Promise<DirectoryCity[]> {
    return executor
      .select({
        id: cities.id,
        regionId: cities.regionId,
        regionName: regions.nameRu,
        nameRu: cities.nameRu,
        nameUz: cities.nameUz,
        nameEn: cities.nameEn,
      })
      .from(cities)
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .where(and(isNull(cities.archivedAt), scope.whereRegion(cities.regionId)))
      .orderBy(asc(regions.sortOrder), asc(cities.nameRu), asc(cities.id));
  }

  activeOurStores(
    scope: RegionScope,
    executor: DbExecutor = this.db,
  ): Promise<(DirectoryOurStore & { name: string })[]> {
    return executor
      .select({
        id: ourStores.id,
        code: ourStores.code,
        name: ourStores.name,
        regionId: cities.regionId,
        regionName: regions.nameRu,
      })
      .from(ourStores)
      .innerJoin(cities, eq(cities.id, ourStores.cityId))
      .innerJoin(regions, eq(regions.id, cities.regionId))
      .where(
        and(isNull(ourStores.archivedAt), scope.whereRegion(cities.regionId)),
      )
      .orderBy(asc(ourStores.code));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }
}
