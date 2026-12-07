import { eq } from 'drizzle-orm';
import {
  cities,
  ourStores,
  stores,
  tasks,
  waves,
} from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';
import type { AppRowsFixture } from './app-rows-fixture';

/**
 * Магазины Korzinka к фикстуре строк (BE-2.17): K215 — в городе маркета (Ташкент),
 * K301 — в Самарканде. Плюс корзина и версия текущей волны.
 */
export async function seedKorzinkaStores(ctx: DbTestApp, fx: AppRowsFixture) {
  const { db } = ctx.database;
  const [wave] = await db
    .select()
    .from(waves)
    .where(eq(waves.id, fx.task.waveId));
  const [task] = await db
    .select({ cityId: stores.cityId })
    .from(tasks)
    .innerJoin(stores, eq(stores.id, tasks.storeId))
    .where(eq(tasks.id, fx.task.id));
  const [samarkand] = await db
    .select()
    .from(cities)
    .where(eq(cities.regionId, ctx.fixtures.regions.samarkand));
  const created = await db
    .insert(ourStores)
    .values([
      { code: 'K215', name: 'Korzinka Чиланзар-2', cityId: task?.cityId ?? '' },
      { code: 'K301', name: 'Korzinka Самарканд', cityId: samarkand?.id ?? '' },
    ])
    .returning();
  return {
    basketId: wave?.basketId ?? '',
    versionId: wave?.basketVersionId ?? '',
    anchorId: created[0]?.id ?? '',
    samarkandStoreId: created[1]?.id ?? '',
  };
}
