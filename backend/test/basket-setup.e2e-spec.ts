import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  BasketComposition,
  BasketFrequency,
  BasketKind,
  ChainKind,
  ReserveMode,
  SkuSet,
  SkuSource,
  StoreRole,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  baskets,
  chains,
  cities,
  ourStores,
  skus,
  skuSales,
  skuStorePrices,
  stores,
} from '../src/database/schema';
import {
  BasketChosenSkuListSchema,
  BasketCompositionStateSchema,
  CompositionCountsSchema,
} from '../src/modules/basket-composition/dto/composition.dto';
import {
  BasketCompetitorListSchema,
  BasketStorePageSchema,
} from '../src/modules/baskets/dto/basket-links.dto';
import { BasketSchema } from '../src/modules/baskets/dto/basket.dto';
import { BasketRegionStoreListSchema } from '../src/modules/baskets/region-stores/region-store.dto';
import { SkuCodesFileResultSchema } from '../src/modules/basket-composition/dto/sku-codes-file.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { type AdminClient, adminClient } from './utils/admin-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { uploadFile } from './utils/multipart';
import { errorOf } from './utils/operator-access';
import { xlsxOf } from './utils/xlsx-files';

describe('Basket wizard: what, where, who, when in one request (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: AdminClient;
  let manager: AdminClient;
  const skuIds: string[] = [];
  const ids = {
    makro: '',
    bazaar: '',
    makroPrimary: '',
    makroReserve: '',
    makroSamarkand: '',
    bazaarStore: '',
    ourStore: '',
    foreignStore: '',
    skus: skuIds,
  };
  const schedule = {
    frequency: BasketFrequency.Week,
    start_date: '2026-12-28',
    end_date: '2026-12-30',
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
    const { db } = ctx.database;
    const [tashkent, samarkand] = await db
      .insert(cities)
      .values([
        { regionId: ctx.fixtures.regions.tashkent, nameRu: 'Ташкент' },
        { regionId: ctx.fixtures.regions.samarkand, nameRu: 'Самарканд' },
      ])
      .returning();
    const [makro, bazaar] = await db
      .insert(chains)
      .values([
        { name: 'Makro', kind: ChainKind.Chain },
        { name: 'Чорсу', kind: ChainKind.Bazaar },
      ])
      .returning();
    ids.makro = makro?.id ?? '';
    ids.bazaar = bazaar?.id ?? '';
    const tk = tashkent?.id ?? '';
    const rows = await db
      .insert(stores)
      .values([
        { chainId: ids.makro, cityId: tk, name: 'Makro 1' },
        {
          chainId: ids.makro,
          cityId: tk,
          name: 'Makro 2',
          role: StoreRole.Reserve,
          reserveMode: ReserveMode.MissingOnly,
        },
        { chainId: ids.makro, cityId: samarkand?.id ?? '', name: 'Makro S' },
        { chainId: ids.bazaar, cityId: tk, name: 'Чорсу' },
      ])
      .returning();
    const storeId = (index: number): string => rows[index]?.id ?? '';
    ids.makroPrimary = storeId(0);
    ids.makroReserve = storeId(1);
    ids.makroSamarkand = storeId(2);
    ids.bazaarStore = storeId(3);
    const ours = await db
      .insert(ourStores)
      .values([
        { code: 'K001', name: 'Korzinka 1', cityId: tk },
        { code: 'K900', name: 'Korzinka S', cityId: samarkand?.id ?? '' },
      ])
      .returning();
    ids.ourStore = ours[0]?.id ?? '';
    ids.foreignStore = ours[1]?.id ?? '';
    const skuRows = await db
      .insert(skus)
      .values(
        ['Молоко', 'Сахар', 'Масло'].map((name, index) => ({
          code: `10000${index}`,
          name,
          source: SkuSource.Xlsx,
          sets: index < 2 ? [SkuSet.Kvi] : [],
        })),
      )
      .returning();
    skuIds.push(...skuRows.map((row) => row.id));
    await db.insert(skuStorePrices).values({
      ourStoreId: ids.ourStore,
      skuId: ids.skus[0] ?? '',
      price: 12_000,
    });
    await db
      .insert(skuSales)
      .values({ skuId: ids.skus[0] ?? '', salesQty: 40 });
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('previews what a set or a list gives before the basket exists', async () => {
    const set = await superadmin.post('/baskets/composition/preview', {
      composition: BasketComposition.Set,
      set_code: SkuSet.Kvi,
    });
    expect(set.status).toBe(HttpStatus.OK);
    expect(CompositionCountsSchema.parse(set.body)).toEqual({
      skus: 2,
      without_price: 1,
      without_sales: 1,
    });
    const noSet = await superadmin.post('/baskets/composition/preview', {
      composition: BasketComposition.Set,
    });
    expect(noSet.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    const denied = await manager.post('/baskets/composition/preview', {
      composition: BasketComposition.Set,
      set_code: SkuSet.Kvi,
    });
    expect(denied.status).toBe(HttpStatus.FORBIDDEN);
  });

  it('reads a list of goods from a file with one SAP code column', async () => {
    const content = await xlsxOf([
      ['Сап код'],
      ['100000'],
      [100002],
      ['100000'],
      ['999001'],
    ]);
    const cookie = await loginAs(ctx.app, LOGINS.superadmin);
    const read = await uploadFile(
      ctx.app,
      cookie,
      '/baskets/composition/skus-file',
      { content, name: 'spisok.xlsx' },
    );
    expect(read.status).toBe(HttpStatus.OK);
    const result = SkuCodesFileResultSchema.parse(read.body);
    expect(result.items.map((item) => item.id)).toEqual([
      ids.skus[0],
      ids.skus[2],
    ]);
    expect(result).toMatchObject({
      unknown_codes: ['999001'],
      unknown_count: 1,
      archived_count: 0,
      duplicates: 1,
    });
    const wrong = await uploadFile(
      ctx.app,
      cookie,
      '/baskets/composition/skus-file',
      { content: await xlsxOf([['Название'], ['Молоко']]), name: 'x.xlsx' },
    );
    expect(wrong.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(wrong.body).code).toBe(ErrorCode.IMPORT_FILE_INVALID);
  });

  it('creates a basket from a set with competitors, stores, reference store, operators and dates', async () => {
    const created = await superadmin.post('/baskets/setup', {
      name: 'KVI',
      composition: { composition: BasketComposition.Set, set_code: SkuSet.Kvi },
      places: [
        { chain_id: ids.makro, region_ids: [ctx.fixtures.regions.tashkent] },
      ],
      store_ids: [ids.bazaarStore],
      region_stores: [
        {
          region_id: ctx.fixtures.regions.tashkent,
          our_store_id: ids.ourStore,
        },
      ],
      operator_ids: [ctx.fixtures.users.operator],
      schedule,
    });
    expect(created.status).toBe(HttpStatus.CREATED);
    const basket = BasketSchema.parse(created.body);
    expect(basket).toMatchObject({
      code: 'KVI',
      kind: BasketKind.Regular,
      composition: BasketComposition.Set,
      set_code: SkuSet.Kvi,
      competitors_count: 2,
      stores_count: 3,
    });
    expect(basket.active_version).toMatchObject({ version: 1, items_count: 2 });
    expect(basket.schedule).toMatchObject({ is_active: true });
    expect(basket.operators.map((operator) => operator.id)).toEqual([
      ctx.fixtures.users.operator,
    ]);

    const competitors = BasketCompetitorListSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}/competitors`)).body,
    );
    expect(competitors.items.map((item) => item.chain_id).sort()).toEqual(
      [ids.makro, ids.bazaar].sort(),
    );
    const bound = BasketStorePageSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}/stores`)).body,
    );
    expect(bound.items.map((item) => item.store_id).sort()).toEqual(
      [ids.makroPrimary, ids.makroReserve, ids.bazaarStore].sort(),
    );
    const regionStores = BasketRegionStoreListSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}/region-stores`)).body,
    );
    expect(
      regionStores.items.find(
        (item) => item.region_id === ctx.fixtures.regions.tashkent,
      )?.our_store.id,
    ).toBe(ids.ourStore);

    const state = BasketCompositionStateSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}/composition`)).body,
    );
    expect(state).toEqual({
      composition: BasketComposition.Set,
      set_code: SkuSet.Kvi,
      counts: { skus: 2, without_price: 1, without_sales: 1 },
      pending: { added: 0, removed: 0, values_changed: false },
    });
  });

  it('numbers the code when the name repeats and keeps a draft switched off', async () => {
    const created = await superadmin.post('/baskets/setup', {
      name: 'KVI',
      kind: BasketKind.Once,
      composition: {
        composition: BasketComposition.List,
        sku_ids: [ids.skus[2], ids.skus[0]],
      },
      schedule: {
        frequency: BasketFrequency.Once,
        start_date: '2026-12-28',
        end_date: '2026-12-29',
        is_active: false,
      },
    });
    expect(created.status).toBe(HttpStatus.CREATED);
    const basket = BasketSchema.parse(created.body);
    expect(basket).toMatchObject({
      code: 'KVI_2',
      kind: BasketKind.Once,
      composition: BasketComposition.List,
      set_code: null,
    });
    expect(basket.schedule?.is_active).toBe(false);
    expect(basket.active_version?.items_count).toBe(2);
    const chosen = BasketChosenSkuListSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}/composition/skus`)).body,
    );
    expect(chosen.items.map((item) => item.id)).toEqual([
      ids.skus[2],
      ids.skus[0],
    ]);

    const toSet = await superadmin.put(`/baskets/${basket.id}/composition`, {
      composition: BasketComposition.Set,
      set_code: SkuSet.Kvi,
    });
    expect(toSet.status).toBe(HttpStatus.OK);
    expect(BasketCompositionStateSchema.parse(toSet.body)).toMatchObject({
      composition: BasketComposition.Set,
      pending: { values_changed: false },
    });
    const after = BasketSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}`)).body,
    );
    expect(after.active_version).toMatchObject({ version: 2, items_count: 2 });

    await ctx.database.db
      .update(skus)
      .set({ sets: [SkuSet.Kvi] })
      .where(eq(skus.id, ids.skus[2] ?? ''));
    const pending = BasketCompositionStateSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}/composition`)).body,
    );
    expect(pending.pending).toEqual({
      added: 1,
      removed: 0,
      values_changed: true,
    });
    const refreshed = await superadmin.post(
      `/baskets/${basket.id}/composition/refresh`,
      {},
    );
    expect(BasketCompositionStateSchema.parse(refreshed.body).pending).toEqual({
      added: 0,
      removed: 0,
      values_changed: false,
    });
  });

  it('creates a file basket without a version and nothing at all when a part is wrong', async () => {
    const file = await superadmin.post('/baskets/setup', {
      name: 'Новый год — акция',
      composition: { composition: BasketComposition.File },
    });
    expect(file.status).toBe(HttpStatus.CREATED);
    expect(BasketSchema.parse(file.body)).toMatchObject({
      code: 'NOVYY_GOD_AKTSIYA',
      composition: BasketComposition.File,
      active_version: null,
      schedule: null,
    });

    const before = (await ctx.database.db.select().from(baskets)).length;
    const wrongRegion = await superadmin.post('/baskets/setup', {
      name: 'Сломанная',
      composition: { composition: BasketComposition.Set, set_code: SkuSet.Kvi },
      places: [
        { chain_id: ids.makro, region_ids: [ctx.fixtures.regions.tashkent] },
      ],
      region_stores: [
        {
          region_id: ctx.fixtures.regions.tashkent,
          our_store_id: ids.foreignStore,
        },
      ],
    });
    expect(wrongRegion.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(wrongRegion.body).code).toBe(
      ErrorCode.STORE_PAIR_REGION_MISMATCH,
    );
    const unknownSku = await superadmin.post('/baskets/setup', {
      name: 'Сломанная',
      composition: {
        composition: BasketComposition.List,
        sku_ids: ['0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5fff'],
      },
    });
    expect(unknownSku.status).toBe(HttpStatus.NOT_FOUND);
    expect(errorOf(unknownSku.body).details).toMatchObject({
      field: 'sku_ids',
    });
    const repeating = await superadmin.post('/baskets/setup', {
      name: 'Разовая с повтором',
      kind: BasketKind.Once,
      composition: { composition: BasketComposition.File },
      schedule,
    });
    expect(repeating.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    const denied = await manager.post('/baskets/setup', {
      name: 'Чужая',
      composition: { composition: BasketComposition.File },
    });
    expect(denied.status).toBe(HttpStatus.FORBIDDEN);
    expect(await ctx.database.db.select().from(baskets)).toHaveLength(before);
  });
});
