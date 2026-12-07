import {
  BasketFrequency,
  BasketVersionStatus,
  ChainKind,
  SkuSource,
  UserRole,
  UserStatus,
} from '../../../common/enums';
import {
  basketCompetitors,
  basketItems,
  basketSchedules,
  basketStores,
  basketVersions,
  baskets,
  chains,
  cities,
  regions,
  skus,
  storeAssignments,
  stores,
  userRegions,
  users,
} from '../../../database/schema';
import type { TestDatabase } from '../../../database/testing/pglite-database';

/**
 * Граф для тестов движка волн: регионы Ташкент и Самарканд, сети Makro и Korzinka-конкурент
 * «Havas», архивная сеть «Old», маркеты (в т.ч. архивный и маркет без сети-конкурента),
 * корзина KVI (неделя, пн, 3 дня) с двумя версиями (v2 активна), операторы и закрепления.
 */
export interface WavesFixture {
  regionIds: { tashkent: string; samarkand: string };
  chainIds: { makro: string; havas: string; old: string; other: string };
  storeIds: {
    makroChilanzar: string;
    makroSamarkand: string;
    havasYunusabad: string;
    archived: string;
    oldChain: string;
    notCompetitor: string;
  };
  basketId: string;
  versionIds: { v1: string; v2: string };
  skuIds: string[];
  operatorIds: { tashkent: string; samarkand: string; disabled: string };
}

const SKU_COUNT = 3;
const WEEKLY_COLLECTION_DAYS = 3;
const MONDAY = 1;

function one<T>(rows: readonly T[]): T {
  const [row] = rows;
  if (row === undefined) {
    throw new Error('Insert returned no rows');
  }
  return row;
}

async function insertChain(db: TestDatabase, name: string, archived = false) {
  return one(
    await db
      .insert(chains)
      .values({
        name,
        kind: ChainKind.Chain,
        archivedAt: archived ? new Date('2026-01-01T00:00:00Z') : null,
      })
      .returning(),
  ).id;
}

export async function createWavesFixture(
  db: TestDatabase,
): Promise<WavesFixture> {
  const [tashkent, samarkand] = await db
    .insert(regions)
    .values([
      {
        code: 'UZ-TK',
        nameRu: 'г. Ташкент',
        nameUz: 'Toshkent',
        nameEn: 'Tashkent',
      },
      {
        code: 'UZ-SA',
        nameRu: 'Самарканд',
        nameUz: 'Samarqand',
        nameEn: 'Samarkand',
      },
    ])
    .returning();
  if (!tashkent || !samarkand) {
    throw new Error('Regions missing');
  }
  const [tkCity, saCity] = await db
    .insert(cities)
    .values([
      { regionId: tashkent.id, nameRu: 'Ташкент' },
      { regionId: samarkand.id, nameRu: 'Самарканд' },
    ])
    .returning();
  if (!tkCity || !saCity) {
    throw new Error('Cities missing');
  }
  const chainIds = {
    makro: await insertChain(db, 'Makro'),
    havas: await insertChain(db, 'Havas'),
    old: await insertChain(db, 'Old', true),
    other: await insertChain(db, 'Other'),
  };
  const store = async (
    chainId: string,
    cityId: string,
    name: string,
    archived = false,
  ) =>
    one(
      await db
        .insert(stores)
        .values({
          chainId,
          cityId,
          name,
          archivedAt: archived ? new Date('2026-01-01T00:00:00Z') : null,
        })
        .returning(),
    ).id;
  const storeIds = {
    makroChilanzar: await store(chainIds.makro, tkCity.id, 'Makro Чиланзар'),
    makroSamarkand: await store(chainIds.makro, saCity.id, 'Makro Самарканд'),
    havasYunusabad: await store(chainIds.havas, tkCity.id, 'Havas Юнусабад'),
    archived: await store(chainIds.makro, tkCity.id, 'Makro закрыт', true),
    oldChain: await store(chainIds.old, tkCity.id, 'Old Сергели'),
    notCompetitor: await store(chainIds.other, tkCity.id, 'Other Мирабад'),
  };
  const basket = one(
    await db.insert(baskets).values({ code: 'KVI', name: 'KVI' }).returning(),
  );
  await db.insert(basketSchedules).values({
    basketId: basket.id,
    frequency: BasketFrequency.Week,
    startWeekday: MONDAY,
    collectionDays: WEEKLY_COLLECTION_DAYS,
  });
  await db.insert(basketCompetitors).values(
    [chainIds.makro, chainIds.havas, chainIds.old].map((chainId) => ({
      basketId: basket.id,
      chainId,
    })),
  );
  await db.insert(basketStores).values(
    Object.values(storeIds).map((storeId) => ({
      basketId: basket.id,
      storeId,
    })),
  );
  const [v1, v2] = await db
    .insert(basketVersions)
    .values([
      {
        basketId: basket.id,
        version: 1,
        status: BasketVersionStatus.Superseded,
      },
      { basketId: basket.id, version: 2, status: BasketVersionStatus.Active },
    ])
    .returning();
  if (!v1 || !v2) {
    throw new Error('Versions missing');
  }
  const skuRows = await db
    .insert(skus)
    .values(
      Array.from({ length: SKU_COUNT }, (_, index) => ({
        code: `10101010${index}-00001`,
        source: SkuSource.Xlsx,
        name: `SKU ${index}`,
      })),
    )
    .returning();
  await db.insert(basketItems).values([
    ...skuRows.map((sku, index) => ({
      versionId: v2.id,
      skuId: sku.id,
      sortOrder: index,
    })),
    { versionId: v1.id, skuId: one(skuRows).id },
  ]);
  const operatorSeeds: readonly (readonly [string, UserStatus])[] = [
    ['+998901000001', UserStatus.Active],
    ['+998901000002', UserStatus.Invited],
    ['+998901000003', UserStatus.Disabled],
  ];
  const operators = await db
    .insert(users)
    .values(
      operatorSeeds.map(([phone, status]) => ({
        role: UserRole.Operator,
        status,
        fullName: `Operator ${phone}`,
        phone,
      })),
    )
    .returning();
  const [opTashkent, opSamarkand, opDisabled] = operators;
  if (!opTashkent || !opSamarkand || !opDisabled) {
    throw new Error('Operators missing');
  }
  await db.insert(userRegions).values([
    { userId: opTashkent.id, regionId: tashkent.id },
    { userId: opSamarkand.id, regionId: samarkand.id },
    { userId: opDisabled.id, regionId: tashkent.id },
  ]);
  await db.insert(storeAssignments).values([
    { storeId: storeIds.makroChilanzar, operatorId: opTashkent.id },
    { storeId: storeIds.makroSamarkand, operatorId: opSamarkand.id },
    { storeId: storeIds.havasYunusabad, operatorId: opDisabled.id },
  ]);
  return {
    regionIds: { tashkent: tashkent.id, samarkand: samarkand.id },
    chainIds,
    storeIds,
    basketId: basket.id,
    versionIds: { v1: v1.id, v2: v2.id },
    skuIds: skuRows.map((sku) => sku.id),
    operatorIds: {
      tashkent: opTashkent.id,
      samarkand: opSamarkand.id,
      disabled: opDisabled.id,
    },
  };
}
