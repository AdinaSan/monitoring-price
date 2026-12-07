import { and, eq } from 'drizzle-orm';
import {
  BasketVersionStatus,
  PackUnit,
  ProductGroup,
} from '../../../common/enums';
import { NodeEnv } from '../../../config/env.constants';
import {
  basketCompetitors,
  basketItemCommercials,
  basketItems,
  basketSchedules,
  basketStores,
  basketVersions,
  baskets,
  categories,
  chains,
  ourStorePrices,
  ourStores,
  skus,
  stores,
} from '../../schema';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from '../../testing/pglite-database';
import { SEEDERS, seedersFor } from '../index';
import type { SeedEnv, SeedLogger } from '../seeder.interface';
import { DEV_SEEDERS } from './index';
import { FixtureSet } from './dev-seed.constants';
import { loadDataset } from './fixtures.loader';

const PGLITE_TIMEOUT_MS = 120_000;
const SPOT_SAP_CODE = '101010102-00005';
const SPOT_PACK_QTY = 1.5;
const BAZAAR_COUNT = 3;
const OUR_STORE_COUNT = 3;
const FIRST_PRICE_STORE_PRICES_PER_SKU = 3;

describe('dev seeders (PGlite)', () => {
  let database: MigratedTestDatabase;
  const messages: string[] = [];
  const logger: SeedLogger = {
    log: (message) => messages.push(message),
    warn: (message) => messages.push(message),
  };
  const env: SeedEnv = { NODE_ENV: NodeEnv.Development };

  const runAll = async (seedEnv: SeedEnv = env): Promise<void> => {
    for (const seeder of [...SEEDERS, ...DEV_SEEDERS]) {
      await seeder.run({ db: database.db, env: seedEnv, logger });
    }
  };

  const basketId = async (code: string): Promise<string> => {
    const [row] = await database.db
      .select({ id: baskets.id })
      .from(baskets)
      .where(eq(baskets.code, code));
    return row?.id ?? '';
  };

  beforeAll(async () => {
    database = await createMigratedTestDatabase();
    await runAll();
    await runAll();
  }, PGLITE_TIMEOUT_MS);

  afterAll(async () => {
    await database.close();
  });

  it('loads every SKU of the three fixtures once', async () => {
    const codes = new Set(
      [FixtureSet.KviArchive, FixtureSet.Kvi, FixtureSet.FirstPrice].flatMap(
        (set) => loadDataset(set).skus.map((row) => row.sap_code),
      ),
    );

    expect(await database.db.$count(skus)).toBe(codes.size);
    expect(await database.db.$count(categories)).toBeGreaterThan(0);
  });

  it('loads competitors per basket and their stores', async () => {
    const kvi = loadDataset(FixtureSet.Kvi);
    const firstPrice = loadDataset(FixtureSet.FirstPrice);
    const kviCompetitors = await database.db
      .select()
      .from(basketCompetitors)
      .where(eq(basketCompetitors.basketId, await basketId('KVI')));
    const firstPriceCompetitors = await database.db
      .select()
      .from(basketCompetitors)
      .where(eq(basketCompetitors.basketId, await basketId('FIRST_PRICE')));

    expect(kviCompetitors).toHaveLength(kvi.competitors.length);
    expect(firstPriceCompetitors).toHaveLength(firstPrice.competitors.length);
    // Сети из разных файлов не дублируются: «Ассорти»/«Assorti», «Макро»/«Makro» — одна запись.
    expect(await database.db.$count(chains)).toBe(
      new Set([...kvi.competitors, ...firstPrice.competitors].map((c) => c.id))
        .size,
    );
    expect(await database.db.$count(stores)).toBe(
      await database.db.$count(chains),
    );
    expect(await database.db.$count(ourStores)).toBe(OUR_STORE_COUNT);
    const paired = await database.db
      .select()
      .from(stores)
      .where(eq(stores.name, 'Фархадский'));
    expect(paired[0]?.ourStoreId).not.toBeNull();
    expect(await database.db.$count(basketStores)).toBeGreaterThan(
      BAZAAR_COUNT,
    );
  });

  it('has an active version per basket and KVI April as superseded v1', async () => {
    const rows = await database.db.select().from(basketVersions);
    const active = rows.filter(
      (row) => row.status === BasketVersionStatus.Active,
    );
    const kviId = await basketId('KVI');
    const kviVersions = rows
      .filter((row) => row.basketId === kviId)
      .sort((a, b) => a.version - b.version);

    expect(active).toHaveLength(2);
    expect(new Set(active.map((row) => row.basketId)).size).toBe(2);
    expect(kviVersions.map((row) => row.status)).toEqual([
      BasketVersionStatus.Superseded,
      BasketVersionStatus.Active,
    ]);
    expect(kviVersions[1]).toMatchObject({
      validFrom: '2026-11-04',
      salesPeriodFrom: '2026-09-12',
      salesPeriodTo: '2026-09-22',
    });
    expect(await database.db.$count(basketSchedules)).toBe(2);
  });

  it('loads items and commercials matching fixture counts', async () => {
    const expectedItems = [
      FixtureSet.KviArchive,
      FixtureSet.Kvi,
      FixtureSet.FirstPrice,
    ]
      .map((set) => loadDataset(set).items.length)
      .reduce((sum, count) => sum + count, 0);
    const firstPrice = loadDataset(FixtureSet.FirstPrice);

    expect(await database.db.$count(basketItems)).toBe(expectedItems);
    expect(await database.db.$count(basketItemCommercials)).toBe(expectedItems);
    expect(await database.db.$count(ourStorePrices)).toBe(
      firstPrice.ourStorePrices.length,
    );
    expect(firstPrice.ourStorePrices.length).toBe(
      firstPrice.items.length * FIRST_PRICE_STORE_PRICES_PER_SKU,
    );
  });

  it('spot-checks one SKU end to end', async () => {
    const kviItem = loadDataset(FixtureSet.Kvi).items.find(
      (item) => item.sap_code === SPOT_SAP_CODE,
    );
    const [row] = await database.db
      .select({
        categorySap: categories.sapCode,
        packQty: skus.packQty,
        packUnit: skus.packUnit,
        ourPrice: basketItems.ourPrice,
        purchasePrice: basketItemCommercials.purchasePrice,
        salesQty: basketItemCommercials.salesQty,
      })
      .from(skus)
      .innerJoin(categories, eq(categories.id, skus.categoryId))
      .innerJoin(basketItems, eq(basketItems.skuId, skus.id))
      .innerJoin(
        basketVersions,
        and(
          eq(basketVersions.id, basketItems.versionId),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      )
      .innerJoin(
        basketItemCommercials,
        eq(basketItemCommercials.basketItemId, basketItems.id),
      )
      .where(eq(skus.code, SPOT_SAP_CODE));

    expect(row).toEqual({
      categorySap: '101010102',
      packQty: SPOT_PACK_QTY,
      packUnit: PackUnit.Liter,
      ourPrice: kviItem?.our_price,
      purchasePrice: 4172,
      salesQty: kviItem?.sales_qty,
    });
  });

  it('sets the product group on categories where Excel knows it', async () => {
    const groups = await database.db
      .selectDistinct({ group: categories.productGroup })
      .from(categories);

    expect(groups.map((row) => row.group)).toContain(ProductGroup.Dry);
  });

  it('refuses to run in production', async () => {
    const before = await database.db.$count(skus);
    messages.length = 0;
    for (const seeder of DEV_SEEDERS) {
      await seeder.run({
        db: database.db,
        env: { NODE_ENV: NodeEnv.Production },
        logger,
      });
    }

    expect(messages.every((message) => message.includes('refused'))).toBe(true);
    expect(await database.db.$count(skus)).toBe(before);
    expect(seedersFor(NodeEnv.Production)).toBe(SEEDERS);
    expect(seedersFor(NodeEnv.Development)).toHaveLength(
      SEEDERS.length + DEV_SEEDERS.length,
    );
  });
});
