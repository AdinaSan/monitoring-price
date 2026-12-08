import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { z } from 'zod';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { BasketVersionStatus, ChainKind, SkuSource } from '../src/common/enums';
import {
  basketItems,
  basketVersions,
  baskets,
  skus,
} from '../src/database/schema';
import { SkuPageSchema } from '../src/modules/skus/dto/sku.dto';
import { OurStorePageSchema } from '../src/modules/our-stores/dto/our-store.dto';
import { ParameterListSchema } from '../src/modules/parameters/dto/parameter.dto';
import { PARAMETER_METADATA } from '../src/modules/parameters/parameter-metadata';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, idOf, itemsOf } from './utils/admin-http';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

/** BE-2.16: справочники для экранов настроек админки — переводы, `ids`, «В корзинах», кандидаты. */
describe('Directory API improvements (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  let seed: LocationsFixture;
  const call = adminHttp(() => ctx);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
    seed = await seedLocations(call, superadmin, ctx.fixtures.regions);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('parameters carry the description in all three languages', async () => {
    const list = await call('get', '/params', superadmin).expect(HttpStatus.OK);
    const items = ParameterListSchema.parse(list.body).items;
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.description).toEqual(expect.any(String));
      expect(item.description_uz).toEqual(expect.any(String));
      expect(item.description_en).toEqual(expect.any(String));
      expect(item.description_uz).not.toBe(item.description);
    }
    for (const metadata of Object.values(PARAMETER_METADATA)) {
      expect(metadata.description.uz).not.toMatch(/[oOgG]['‘’ʻ`]|sh|ch/i);
    }
  });

  it('stores and our stores show region and city names in every language', async () => {
    await call('patch', `/cities/${seed.tashkentCity}`, superadmin, {
      name_uz: 'Toşkent',
    }).expect(HttpStatus.OK);
    const store = await call(
      'get',
      `/stores/${seed.tashkentShop}`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(store.body).toMatchObject({
      region_name_ru: 'г. Ташкент',
      region_name_uz: 'Toşkent ş.',
      region_name_en: 'Tashkent city',
      city_name_uz: 'Toşkent',
      city_name_en: 'Ташкент',
    });
    const ours = await call('get', '/our-stores', superadmin).expect(
      HttpStatus.OK,
    );
    expect(OurStorePageSchema.parse(ours.body).items).toContainEqual(
      expect.objectContaining({
        id: seed.ourSamarkand,
        region_name_uz: 'Samarqand v.',
        region_name_en: 'Samarkand region',
        city_name_uz: 'Самарканд',
      }),
    );
    const basketId = await createBasket();
    await call(
      'put',
      `/baskets/${basketId}/region-stores/${ctx.fixtures.regions.samarkand}`,
      superadmin,
      { our_store_id: seed.ourSamarkand },
    ).expect(HttpStatus.OK);
    const regionStores = await call(
      'get',
      `/baskets/${basketId}/region-stores`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(regionStores.body).toMatchObject({
      items: [
        {
          region_name_ru: 'Самаркандская обл.',
          region_name_uz: 'Samarqand v.',
          region_name_en: 'Samarkand region',
        },
      ],
    });
  });

  it('lists chains and SKUs by ids and filters SKUs by baskets', async () => {
    const [milk, bread, tea] = await seedSkus();
    const byIds = await call(
      'get',
      `/skus?ids=${milk},${tea},${milk}`,
      superadmin,
    ).expect(HttpStatus.OK);
    const found = SkuPageSchema.parse(byIds.body);
    expect(found.items.map((item) => item.id).sort()).toEqual(
      [milk, tea].sort(),
    );
    expect(found.meta.total).toBe(2);
    await call('get', '/skus?ids=not-a-uuid', superadmin).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );

    const inBaskets = await call('get', '/skus?in_baskets=true', superadmin);
    expect(inBaskets.body).toMatchObject({
      items: [{ id: milk, baskets_count: 1 }],
      meta: { total: 1 },
    });
    const outside = await call('get', '/skus?in_baskets=false', superadmin);
    const outsideItems = SkuPageSchema.parse(outside.body).items;
    expect(outsideItems).toContainEqual(
      expect.objectContaining({ id: bread, baskets_count: 0 }),
    );
    expect(outsideItems.map((item) => item.id)).not.toContain(milk);

    const chains = await call(
      'get',
      `/chains?ids=${seed.bazaar}`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(chains.body).toMatchObject({
      items: [{ id: seed.bazaar, kind: ChainKind.Bazaar }],
      meta: { total: 1 },
    });

    const category = idOf(
      (
        await call('post', '/categories', superadmin, {
          name_ru: 'Молочное',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    const categories = await call(
      'get',
      `/categories?ids=${category}`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(categories.body).toMatchObject({
      items: [{ id: category }],
      meta: { total: 1 },
    });
  });

  it('offers office staff as basket owners to settings.manage only', async () => {
    const list = await call(
      'get',
      '/baskets/owner-candidates',
      superadmin,
    ).expect(HttpStatus.OK);
    const items = itemsOf(list.body, z.object({ role: z.string() }));
    expect(items.map((item) => item.role).sort()).toEqual([
      'approver',
      'manager',
      'super',
    ]);
    await call('get', '/baskets/owner-candidates', manager).expect(
      HttpStatus.FORBIDDEN,
    );
  });

  it('exposes Content-Disposition to the admin origin', async () => {
    const response = await request(ctx.app.getHttpServer())
      .get('/api/v1/health')
      .set(HttpHeader.Origin, ADMIN_ORIGIN);
    const exposed = String(response.headers['access-control-expose-headers']);
    expect(exposed).toContain('Content-Disposition');
    expect(exposed).toContain('X-Request-Id');
  });

  async function createBasket(): Promise<string> {
    return idOf(
      (
        await call('post', '/baskets', superadmin, {
          code: 'KVI',
          name: 'KVI',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
  }

  /** Три SKU; молоко — в активной версии действующей корзины, чай — только в архивной корзине. */
  async function seedSkus(): Promise<[string, string, string]> {
    const { db } = ctx.database;
    const rows = await db
      .insert(skus)
      .values([
        { code: '200001', source: SkuSource.Xlsx, name: 'Молоко' },
        { code: '200002', source: SkuSource.Xlsx, name: 'Хлеб' },
        { code: '200003', source: SkuSource.Xlsx, name: 'Чай' },
      ])
      .returning({ id: skus.id });
    const [milk, bread, tea] = rows.map((row) => row.id);
    if (!milk || !bread || !tea) {
      throw new Error('SKU fixtures were not created');
    }
    const activeBasket = await insertBasket('ACT', null);
    const archivedBasket = await insertBasket('OLD', new Date());
    await insertItem(activeBasket, 1, BasketVersionStatus.Active, milk);
    await insertItem(activeBasket, 2, BasketVersionStatus.Draft, bread);
    await insertItem(archivedBasket, 1, BasketVersionStatus.Active, tea);
    return [milk, bread, tea];
  }

  async function insertBasket(
    code: string,
    archivedAt: Date | null,
  ): Promise<string> {
    const [row] = await ctx.database.db
      .insert(baskets)
      .values({ code, name: code, archivedAt })
      .returning({ id: baskets.id });
    return row?.id ?? '';
  }

  async function insertItem(
    basketId: string,
    version: number,
    status: BasketVersionStatus,
    skuId: string,
  ): Promise<void> {
    const { db } = ctx.database;
    const [row] = await db
      .insert(basketVersions)
      .values({ basketId, version, status })
      .returning({ id: basketVersions.id });
    await db.insert(basketItems).values({ versionId: row?.id ?? '', skuId });
  }
});
