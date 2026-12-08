import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import {
  basketRegionStores,
  cities,
  ourStores,
  regions,
} from '../../../database/schema';

/** Опорные магазины Korzinka корзины по регионам (BE-2.17). */
@Injectable()
export class RegionStoresRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  list(basketId: string) {
    return this.db
      .select({
        regionId: regions.id,
        regionNameRu: regions.nameRu,
        regionNameUz: regions.nameUz,
        regionNameEn: regions.nameEn,
        ourStoreId: ourStores.id,
        ourStoreCode: ourStores.code,
        ourStoreName: ourStores.name,
      })
      .from(basketRegionStores)
      .innerJoin(regions, eq(regions.id, basketRegionStores.regionId))
      .innerJoin(ourStores, eq(ourStores.id, basketRegionStores.ourStoreId))
      .where(eq(basketRegionStores.basketId, basketId))
      .orderBy(asc(regions.nameRu));
  }

  async find(
    basketId: string,
    regionId: string,
    executor: DbExecutor = this.db,
  ) {
    const [row] = await executor
      .select()
      .from(basketRegionStores)
      .where(
        and(
          eq(basketRegionStores.basketId, basketId),
          eq(basketRegionStores.regionId, regionId),
        ),
      );
    return row;
  }

  async ourStore(id: string) {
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

  async regionExists(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: regions.id })
      .from(regions)
      .where(eq(regions.id, id));
    return row !== undefined;
  }

  async set(
    tx: DbExecutor,
    value: {
      basketId: string;
      regionId: string;
      ourStoreId: string;
      actorId: string;
    },
  ): Promise<void> {
    await tx
      .insert(basketRegionStores)
      .values({
        basketId: value.basketId,
        regionId: value.regionId,
        ourStoreId: value.ourStoreId,
        createdBy: value.actorId,
      })
      .onConflictDoUpdate({
        target: [basketRegionStores.basketId, basketRegionStores.regionId],
        set: { ourStoreId: value.ourStoreId, createdBy: value.actorId },
      });
  }

  async remove(
    tx: DbExecutor,
    basketId: string,
    regionId: string,
  ): Promise<void> {
    await tx
      .delete(basketRegionStores)
      .where(
        and(
          eq(basketRegionStores.basketId, basketId),
          eq(basketRegionStores.regionId, regionId),
        ),
      );
  }
}
