import { and, eq, isNull, sql } from 'drizzle-orm';
import { chains, cities, ourStores, regions, stores } from '../../schema';
import type { SeedDatabase, Seeder } from '../seeder.interface';
import {
  CHAIN_KIND_BY_FIXTURE,
  CHAIN_NAME_BY_FIXTURE_ID,
  CHAIN_STORE_NAME_SUFFIX,
  DEV_CITY_NAME_EN,
  DEV_CITY_NAME_RU,
  DEV_CITY_NAME_UZ,
  DEV_REGION_CODE,
  FIXTURE_LOAD_ORDER,
  OUR_STORE_NAME_PREFIX,
} from './dev-seed.constants';
import { isDevSeedAllowed } from './dev-seed.guard';
import { loadDataset } from './fixtures.loader';
import type { CompetitorRow } from './fixtures.schema';

const SEEDER_NAME = 'dev-competitors';

/** Название сети в системе: единое для всех файлов, иначе — как в Excel. */
export function chainNameOf(competitor: CompetitorRow): string {
  return CHAIN_NAME_BY_FIXTURE_ID[competitor.id] ?? competitor.name;
}

async function ensureCity(db: SeedDatabase): Promise<string> {
  const [region] = await db
    .select({ id: regions.id })
    .from(regions)
    .where(eq(regions.code, DEV_REGION_CODE));
  if (region === undefined) {
    throw new Error(
      `${SEEDER_NAME}: region ${DEV_REGION_CODE} not found, run base seeds first`,
    );
  }
  const condition = and(
    eq(cities.regionId, region.id),
    eq(cities.nameRu, DEV_CITY_NAME_RU),
    isNull(cities.archivedAt),
  );
  const [existing] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(condition);
  if (existing !== undefined) {
    return existing.id;
  }
  const [created] = await db
    .insert(cities)
    .values({
      regionId: region.id,
      nameRu: DEV_CITY_NAME_RU,
      nameUz: DEV_CITY_NAME_UZ,
      nameEn: DEV_CITY_NAME_EN,
    })
    .returning({ id: cities.id });
  if (created === undefined) {
    throw new Error(`${SEEDER_NAME}: city insert returned nothing`);
  }
  return created.id;
}

async function ensureChain(
  db: SeedDatabase,
  name: string,
  kind: CompetitorRow['kind'],
): Promise<string> {
  const condition = and(
    sql`lower(${chains.name}) = lower(${name})`,
    isNull(chains.archivedAt),
  );
  const [existing] = await db
    .select({ id: chains.id })
    .from(chains)
    .where(condition);
  if (existing !== undefined) {
    return existing.id;
  }
  const [created] = await db
    .insert(chains)
    .values({ name, kind: CHAIN_KIND_BY_FIXTURE[kind] })
    .returning({ id: chains.id });
  if (created === undefined) {
    throw new Error(`${SEEDER_NAME}: chain insert returned nothing`);
  }
  return created.id;
}

async function ensureStore(
  db: SeedDatabase,
  chainId: string,
  cityId: string,
  name: string,
  ourStoreId: string | null,
): Promise<void> {
  const [existing] = await db
    .select({ id: stores.id })
    .from(stores)
    .where(
      and(
        eq(stores.chainId, chainId),
        eq(stores.cityId, cityId),
        eq(stores.name, name),
        isNull(stores.archivedAt),
      ),
    );
  if (existing === undefined) {
    await db.insert(stores).values({ chainId, cityId, name, ourStoreId });
  } else {
    await db
      .update(stores)
      .set({ ourStoreId, updatedAt: sql`now()` })
      .where(eq(stores.id, existing.id));
  }
}

/**
 * Сети и базары конкурентов, их маркеты в Ташкенте, наши магазины (K-коды) и пары
 * «базар — наш магазин» для First Price. Адресов маркетов в Excel нет: на сеть — один маркет
 * «<сеть> — Ташкент», базар — сам маркет.
 */
export const devCompetitorsSeeder: Seeder = {
  name: SEEDER_NAME,
  async run(context) {
    if (!isDevSeedAllowed(context, SEEDER_NAME)) {
      return;
    }
    const { db, logger } = context;
    const datasets = FIXTURE_LOAD_ORDER.map(loadDataset);
    const cityId = await ensureCity(db);

    const ourStoreCodes = new Set(
      datasets.flatMap((dataset) =>
        dataset.storePairs.map((p) => p.our_store_code),
      ),
    );
    for (const code of ourStoreCodes) {
      await db
        .insert(ourStores)
        .values({ code, name: `${OUR_STORE_NAME_PREFIX} ${code}`, cityId })
        .onConflictDoUpdate({
          target: ourStores.code,
          set: {
            name: sql`excluded.name`,
            cityId: sql`excluded.city_id`,
            updatedAt: sql`now()`,
          },
        });
    }
    const ourStoreRows = await db
      .select({ id: ourStores.id, code: ourStores.code })
      .from(ourStores);
    const ourStoreIdByCode = new Map(
      ourStoreRows.map((row) => [row.code, row.id]),
    );

    const pairedStoreCode = new Map(
      datasets.flatMap((dataset) =>
        dataset.storePairs.map(
          (pair) => [pair.bazaar, pair.our_store_code] as const,
        ),
      ),
    );
    const competitors = new Map(
      datasets
        .flatMap((dataset) => dataset.competitors)
        .map((row) => [row.id, row]),
    );
    for (const competitor of competitors.values()) {
      const name = chainNameOf(competitor);
      const chainId = await ensureChain(db, name, competitor.kind);
      const pairedCode = pairedStoreCode.get(competitor.id);
      await ensureStore(
        db,
        chainId,
        cityId,
        competitor.kind === 'bazaar'
          ? name
          : `${name} — ${CHAIN_STORE_NAME_SUFFIX}`,
        pairedCode === undefined
          ? null
          : (ourStoreIdByCode.get(pairedCode) ?? null),
      );
    }
    logger.log(
      `${SEEDER_NAME}: ${competitors.size} chains with one store each, ${ourStoreCodes.size} our stores, ${pairedStoreCode.size} pairs`,
    );
  },
};
