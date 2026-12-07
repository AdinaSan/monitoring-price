import {
  BasketFrequency,
  BasketVersionStatus,
  ChainKind,
  SkuSource,
  UserRole,
} from '../../src/common/enums';
import {
  basketCompetitors,
  basketItems,
  basketSchedules,
  basketStores,
  basketVersions,
  baskets,
  chains,
  cities,
  skus,
  stores,
  userRegions,
  users,
} from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';

export interface AssignmentsFixture {
  basketId: string;
  store: { tk1: string; tk2: string; sa1: string };
  operator: { tashkent: string; samarkand: string };
}

/**
 * Корзина KVI (неделя, пн) с конкурентом Makro и тремя маркетами: два в Ташкенте, один
 * в Самарканде; активная версия с одним SKU; операторы Ташкента (из admin-fixtures) и Самарканда.
 */
export async function seedAssignmentsFixture(
  ctx: DbTestApp,
): Promise<AssignmentsFixture> {
  const { db } = ctx.database;
  const { regions: r, users: u } = ctx.fixtures;
  const [tk, sa] = await db
    .insert(cities)
    .values([
      { regionId: r.tashkent, nameRu: 'Ташкент' },
      { regionId: r.samarkand, nameRu: 'Самарканд' },
    ])
    .returning();
  const [chain] = await db
    .insert(chains)
    .values({ name: 'Makro', kind: ChainKind.Chain })
    .returning();
  const chainId = chain?.id ?? '';
  const storeRows = await db
    .insert(stores)
    .values([
      { chainId, cityId: tk?.id ?? '', name: 'Makro TK 1' },
      { chainId, cityId: tk?.id ?? '', name: 'Makro TK 2' },
      { chainId, cityId: sa?.id ?? '', name: 'Makro SA 1' },
    ])
    .returning();
  const [tk1 = '', tk2 = '', sa1 = ''] = storeRows.map((row) => row.id);
  const [basket] = await db
    .insert(baskets)
    .values({ code: 'KVI', name: 'KVI' })
    .returning();
  const basketId = basket?.id ?? '';
  await db.insert(basketSchedules).values({
    basketId,
    frequency: BasketFrequency.Week,
    startWeekday: 1,
    collectionDays: 3,
  });
  await db.insert(basketCompetitors).values({ basketId, chainId });
  await db
    .insert(basketStores)
    .values(storeRows.map((row) => ({ basketId, storeId: row.id })));
  const [version] = await db
    .insert(basketVersions)
    .values({ basketId, version: 1, status: BasketVersionStatus.Active })
    .returning();
  const [sku] = await db
    .insert(skus)
    .values({ code: '101010102-00005', source: SkuSource.Xlsx, name: 'Вода' })
    .returning();
  await db
    .insert(basketItems)
    .values({ versionId: version?.id ?? '', skuId: sku?.id ?? '' });
  const [saOperator] = await db
    .insert(users)
    .values({
      role: UserRole.Operator,
      fullName: 'Operator SA',
      phone: '+998901234500',
    })
    .returning();
  const samarkand = saOperator?.id ?? '';
  await db.insert(userRegions).values([
    { userId: u.operator, regionId: r.tashkent },
    { userId: samarkand, regionId: r.samarkand },
  ]);
  return {
    basketId,
    store: { tk1, tk2, sa1 },
    operator: { tashkent: u.operator, samarkand },
  };
}
