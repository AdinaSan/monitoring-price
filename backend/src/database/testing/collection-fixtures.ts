import {
  AssignmentKind,
  BasketVersionStatus,
  ChainKind,
  SkuSource,
  UserRole,
} from '../../common/enums';
import {
  basketItems,
  baskets,
  basketVersions,
  chains,
  cities,
  regions,
  skus,
  stores,
  tasks,
  users,
  waves,
} from '../schema';
import type { TestDatabase } from './pglite-database';

/** Минимальный граф «регион → маркет → корзина → волна → задания» для тестов ограничений. */
export interface CollectionFixture {
  regionId: string;
  cityId: string;
  storeIds: [string, string];
  basketId: string;
  versionId: string;
  skuId: string;
  basketItemId: string;
  waveId: string;
  taskIds: [string, string];
  operatorIds: [string, string];
}

const WAVE_START = new Date('2026-11-02T00:00:00+05:00');
const WAVE_END = new Date('2026-11-05T00:00:00+05:00');
const WAVE_ISO_YEAR = 2026;
const WAVE_ISO_WEEK = 45;
const OPERATOR_PHONES = ['+998901112233', '+998901112244'] as const;

/** Возвращает первую строку результата insert … returning или падает. */
function first<T>(rows: readonly T[]): T {
  const [row] = rows;
  if (row === undefined) {
    throw new Error('Insert returned no rows');
  }
  return row;
}

export async function createCollectionFixture(
  db: TestDatabase,
): Promise<CollectionFixture> {
  const region = first(
    await db
      .insert(regions)
      .values({
        code: 'UZ-TEST',
        nameRu: 'Тест',
        nameUz: 'Test',
        nameEn: 'Test',
      })
      .returning(),
  );
  const city = first(
    await db
      .insert(cities)
      .values({ regionId: region.id, nameRu: 'Ташкент' })
      .returning(),
  );
  const chain = first(
    await db
      .insert(chains)
      .values({ name: 'Makro', kind: ChainKind.Chain })
      .returning(),
  );
  const storeRows = await db
    .insert(stores)
    .values([
      { chainId: chain.id, cityId: city.id, name: 'Makro Чиланзар' },
      { chainId: chain.id, cityId: city.id, name: 'Makro Юнусабад' },
    ])
    .returning();
  const basket = first(
    await db.insert(baskets).values({ code: 'KVI', name: 'KVI' }).returning(),
  );
  const version = first(
    await db
      .insert(basketVersions)
      .values({
        basketId: basket.id,
        version: 1,
        status: BasketVersionStatus.Active,
      })
      .returning(),
  );
  const sku = first(
    await db
      .insert(skus)
      .values({
        code: '101010102-00005',
        source: SkuSource.Xlsx,
        name: 'Hydrolife Вода Eco без газа 1,5л',
      })
      .returning(),
  );
  const item = first(
    await db
      .insert(basketItems)
      .values({ versionId: version.id, skuId: sku.id, ourPrice: 4790 })
      .returning(),
  );
  const wave = first(
    await db
      .insert(waves)
      .values({
        basketId: basket.id,
        basketVersionId: version.id,
        isoYear: WAVE_ISO_YEAR,
        number: WAVE_ISO_WEEK,
        startsAt: WAVE_START,
        endsAt: WAVE_END,
        weightsFrozenAt: WAVE_START,
      })
      .returning(),
  );
  const operators = await db
    .insert(users)
    .values(
      OPERATOR_PHONES.map((phone) => ({
        role: UserRole.Operator,
        fullName: `Operator ${phone}`,
        phone,
      })),
    )
    .returning();
  const [store1, store2] = storeRows;
  const [operator1, operator2] = operators;
  if (!store1 || !store2 || !operator1 || !operator2) {
    throw new Error('Fixture rows missing');
  }
  const taskRows = await db
    .insert(tasks)
    .values(
      [store1, store2].map((store) => ({
        waveId: wave.id,
        storeId: store.id,
        regionId: region.id,
        operatorId: operator1.id,
        assignmentKind: AssignmentKind.Permanent,
      })),
    )
    .returning();
  const [task1, task2] = taskRows;
  if (!task1 || !task2) {
    throw new Error('Fixture tasks missing');
  }
  return {
    regionId: region.id,
    cityId: city.id,
    storeIds: [store1.id, store2.id],
    basketId: basket.id,
    versionId: version.id,
    skuId: sku.id,
    basketItemId: item.id,
    waveId: wave.id,
    taskIds: [task1.id, task2.id],
    operatorIds: [operator1.id, operator2.id],
  };
}
