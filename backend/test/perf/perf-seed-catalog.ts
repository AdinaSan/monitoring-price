import { asc, sql } from 'drizzle-orm';
import {
  BasketVersionStatus,
  ChainKind,
  SkuSource,
  UserRole,
} from '../../src/common/enums';
import {
  basketCompetitors,
  basketItemCommercials,
  basketItems,
  baskets,
  basketStores,
  basketVersions,
  categories,
  chains,
  cities,
  regions,
  skus,
  stores,
  userRegions,
  users,
} from '../../src/database/schema';
import type { TestDatabase } from '../../src/database/testing/pglite-database';
import { one } from '../fixtures/app-rows-catalog';
import type { PerfVolumes } from './perf-volumes';

export interface PerfCatalog {
  basketId: string;
  versionId: string;
  chainIds: string[];
  /** Маркет i ↔ регион, оператор i % operators. */
  stores: { id: string; regionId: string }[];
  operatorIds: string[];
}

const CHAINS: readonly [string, ChainKind][] = [
  ['Makro', ChainKind.Chain],
  ['Havas', ChainKind.Chain],
  ['Baraka', ChainKind.Chain],
  ['Carrefour', ChainKind.Chain],
  ['Asia', ChainKind.Chain],
  ['Чорсу', ChainKind.Bazaar],
];
const EXTRA_REGIONS = [
  ['UZ-AN', 'Андижанская обл.', 'Andijon v.', 'Andijan region'],
  ['UZ-FA', 'Ферганская обл.', 'Fargʼona v.', 'Fergana region'],
] as const;
const OPERATOR_PHONE_BASE = 998_901_000_000;
const TELEGRAM_ID_BASE = 700_000_000;
/** Цена Korzinka SKU корзины: 5 000 … 54 500 сум. */
const OUR_PRICE_MIN = 5_000;
const OUR_PRICE_STEP = 500;
const OUR_PRICE_SPREAD = 100;

/**
 * Справочник профилирования: 4 региона (2 из admin-fixtures + 2), город на регион, 6 сетей
 * (одна — базар), маркеты по кругу, категории и SKU (generate_series), корзина KVI с активной
 * версией из `basketSize` SKU, равномерно по справочнику, операторы с Telegram и регионом маркета.
 */
export async function seedPerfCatalog(
  db: TestDatabase,
  fixtureRegions: readonly string[],
  volumes: PerfVolumes,
): Promise<PerfCatalog> {
  const extra = await db
    .insert(regions)
    .values(
      EXTRA_REGIONS.map(([code, nameRu, nameUz, nameEn], index) => ({
        code,
        nameRu,
        nameUz,
        nameEn,
        sortOrder: index + fixtureRegions.length + 1,
      })),
    )
    .returning({ id: regions.id });
  const regionIds = [...fixtureRegions, ...extra.map((row) => row.id)];
  const cityRows = await db
    .insert(cities)
    .values(
      regionIds.map((regionId, i) => ({ regionId, nameRu: `Город ${i}` })),
    )
    .returning({ id: cities.id, regionId: cities.regionId });
  const chainRows = await db
    .insert(chains)
    .values(CHAINS.map(([name, kind]) => ({ name, kind })))
    .returning({ id: chains.id });
  const storeRows = await db
    .insert(stores)
    .values(
      Array.from({ length: volumes.stores }, (_, i) => ({
        chainId: chainRows[i % chainRows.length]?.id ?? '',
        cityId: cityRows[i % cityRows.length]?.id ?? '',
        name: `Маркет ${String(i + 1).padStart(3, '0')}`,
      })),
    )
    .returning({ id: stores.id, cityId: stores.cityId });

  await db.execute(sql`
    insert into ${categories} (sap_code, name_ru)
    select '1010' || lpad(g::text, 5, '0'), 'Категория ' || g
    from generate_series(1, ${volumes.categories}) g`);
  await db.execute(sql`
    insert into ${skus} (code, source, name, category_id)
    select c.sap_code || '-' || lpad(g::text, 5, '0'), ${SkuSource.Xlsx}::sku_source,
           'Товар ' || g || ' ' || c.name_ru, c.id
    from generate_series(1, ${volumes.skus}) g
    join (select id, sap_code, name_ru, row_number() over (order by sap_code) as n
          from ${categories}) c on c.n = 1 + g % ${volumes.categories}`);

  const basket = one(
    await db.insert(baskets).values({ code: 'KVI', name: 'KVI' }).returning(),
  );
  const version = one(
    await db
      .insert(basketVersions)
      .values({
        basketId: basket.id,
        version: 1,
        status: BasketVersionStatus.Active,
      })
      .returning(),
  );
  const step = Math.max(1, Math.floor(volumes.skus / volumes.basketSize));
  const allSkus = await db
    .select({ id: skus.id })
    .from(skus)
    .orderBy(asc(skus.code));
  const basketSkus = allSkus
    .filter((_, i) => i % step === 0)
    .slice(0, volumes.basketSize);
  const items = await db
    .insert(basketItems)
    .values(
      basketSkus.map((sku, i) => ({
        versionId: version.id,
        skuId: sku.id,
        sortOrder: i,
        ourPrice: OUR_PRICE_MIN + (i % OUR_PRICE_SPREAD) * OUR_PRICE_STEP,
      })),
    )
    .returning({ id: basketItems.id });
  await db
    .insert(basketItemCommercials)
    .values(
      items.map((item, i) => ({ basketItemId: item.id, salesQty: i + 1 })),
    );
  await db
    .insert(basketStores)
    .values(
      storeRows.map((store) => ({ basketId: basket.id, storeId: store.id })),
    );
  await db
    .insert(basketCompetitors)
    .values(
      chainRows.map((chain) => ({ basketId: basket.id, chainId: chain.id })),
    );

  const regionOfCity = new Map(cityRows.map((c) => [c.id, c.regionId]));
  const storeList = storeRows.map((store) => ({
    id: store.id,
    regionId: regionOfCity.get(store.cityId) ?? '',
  }));
  const operators = await db
    .insert(users)
    .values(
      Array.from({ length: volumes.operators }, (_, i) => ({
        role: UserRole.Operator,
        fullName: `Оператор ${i + 1}`,
        phone: `+${String(OPERATOR_PHONE_BASE + i)}`,
        telegramId: TELEGRAM_ID_BASE + i,
      })),
    )
    .returning({ id: users.id });
  await db.insert(userRegions).values(
    operators.map((operator, i) => ({
      userId: operator.id,
      regionId: storeList[i % storeList.length]?.regionId ?? '',
    })),
  );
  return {
    basketId: basket.id,
    versionId: version.id,
    chainIds: chainRows.map((chain) => chain.id),
    stores: storeList,
    operatorIds: operators.map((operator) => operator.id),
  };
}
