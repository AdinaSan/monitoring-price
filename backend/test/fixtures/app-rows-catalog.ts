import {
  BasketVersionStatus,
  ChainKind,
  PackUnit,
  SkuSource,
  UserRole,
} from '../../src/common/enums';
import {
  basketItems,
  basketVersions,
  baskets,
  categories,
  chains,
  cities,
  skus,
  stores,
  userRegions,
  users,
} from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';

export const one = <T>(rows: readonly T[]): T => {
  const [row] = rows;
  if (row === undefined) {
    throw new Error('Insert returned no rows');
  }
  return row;
};

/**
 * Справочник для строк: маркеты Makro (два в Ташкенте, один в Самарканде), категории
 * «Молочные продукты» и «Хлеб», пять SKU в корзине KVI v1, операторы A и B (Ташкент).
 */
export async function seedRowsCatalog(ctx: DbTestApp) {
  const { db } = ctx.database;
  const { regions } = ctx.fixtures;
  const [tk, sa] = await db
    .insert(cities)
    .values([
      { regionId: regions.tashkent, nameRu: 'Ташкент' },
      { regionId: regions.samarkand, nameRu: 'Самарканд' },
    ])
    .returning();
  const chain = one(
    await db
      .insert(chains)
      .values({ name: 'Makro', kind: ChainKind.Chain })
      .returning(),
  );
  const [store, store2, store3] = await db
    .insert(stores)
    .values([
      { chainId: chain.id, cityId: tk?.id ?? '', name: 'Makro Чиланзар' },
      { chainId: chain.id, cityId: tk?.id ?? '', name: 'Makro Юнусабад' },
      { chainId: chain.id, cityId: sa?.id ?? '', name: 'Makro Самарканд' },
    ])
    .returning();
  const [dairy, bread] = await db
    .insert(categories)
    .values([
      {
        sapCode: '101010102',
        nameRu: 'Молочные продукты',
        nameUz: 'Sut mahsulotlari',
      },
      { sapCode: '101020101', nameRu: 'Хлеб' },
    ])
    .returning();
  const sku = (code: string, name: string, categoryId: string | undefined) => ({
    code,
    name,
    source: SkuSource.Xlsx,
    categoryId,
  });
  const skuRows = await db
    .insert(skus)
    .values([
      {
        ...sku('101010102-00005', 'Молоко Nestle 3,2% 1л', dairy?.id),
        packQty: 1,
        packUnit: PackUnit.Liter,
        spec: 'Только в бутылке',
        ean: '4600680000001',
      },
      sku('101010102-00007', 'Кефир 2,5% 900г', dairy?.id),
      sku('101020101-00001', 'Хлеб Бородинский', bread?.id),
      sku('101020101-00002', 'Соль поваренная 1кг', bread?.id),
      sku('101010102-00009', 'Сметана 20%', dairy?.id),
    ])
    .returning();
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
  const items = await db
    .insert(basketItems)
    .values(
      skuRows.map((row, index) => ({
        versionId: version.id,
        skuId: row.id,
        sortOrder: index,
      })),
    )
    .returning();
  const [opA, opB] = await db
    .insert(users)
    .values(
      ['+998901000101', '+998901000102'].map((phone, index) => ({
        role: UserRole.Operator,
        fullName: index === 0 ? 'Шахзод Рахимов' : 'Азиз Каримов',
        phone,
      })),
    )
    .returning();
  const a = opA?.id ?? '';
  const b = opB?.id ?? '';
  await db.insert(userRegions).values([
    { userId: a, regionId: regions.tashkent },
    { userId: b, regionId: regions.tashkent },
  ]);

  return {
    storeIds: [store?.id ?? '', store2?.id ?? '', store3?.id ?? ''] as const,
    categoryIds: { dairy: dairy?.id ?? '', bread: bread?.id ?? '' },
    basketId: basket.id,
    versionId: version.id,
    items,
    operators: { a, b },
  };
}
