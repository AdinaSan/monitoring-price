import { HttpStatus } from '@nestjs/common';
import { BasketVersionStatus, SkuSource } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  basketItems,
  basketVersions,
  baskets,
  skus,
} from '../src/database/schema';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

describe('Our store prices (e2e, PGlite)', () => {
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

  it('supports prices per basket item: upsert, list, validation, scope, delete', async () => {
    const itemIds = await seedBasketItems();
    const base = `/our-stores/${seed.ourTashkent}/prices`;
    const saved = await call('put', base, superadmin, {
      items: [
        { basket_item_id: itemIds[0], price: 11900, regular_price: 12900 },
        { basket_item_id: itemIds[1], price: 8500 },
      ],
    }).expect(HttpStatus.OK);
    expect(saved.body).toMatchObject({
      items: [
        {
          price: 11900,
          regular_price: 12900,
          is_promo: true,
          sku_code: '104233',
        },
        { price: 8500, regular_price: null, is_promo: false },
      ],
    });
    await call('put', base, superadmin, {
      items: [{ basket_item_id: itemIds[1], price: 9000 }],
    }).expect(HttpStatus.OK);

    const list = await call(
      'get',
      `${base}?q=молоко&page_size=1`,
      manager,
    ).expect(HttpStatus.OK);
    expect(list.body).toMatchObject({
      items: [
        { sku_name: 'Молоко 1 л', version_status: BasketVersionStatus.Active },
      ],
      meta: { total: 1 },
    });
    const all = await call('get', base, manager).expect(HttpStatus.OK);
    expect(all.body).toMatchObject({ meta: { total: 2 } });
    const store = await call(
      'get',
      `/our-stores/${seed.ourTashkent}`,
      manager,
    ).expect(HttpStatus.OK);
    expect(store.body).toMatchObject({ prices_count: 2 });

    await call('put', base, superadmin, {
      items: [
        { basket_item_id: itemIds[0], price: 13000, regular_price: 12000 },
      ],
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await call('put', base, superadmin, {
      items: [
        { basket_item_id: itemIds[0], price: 1 },
        { basket_item_id: itemIds[0], price: 2 },
      ],
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const unknown = await call('put', base, superadmin, {
      items: [
        { basket_item_id: '0194a1b2-0000-7000-8000-00000000dead', price: 5 },
      ],
    }).expect(HttpStatus.NOT_FOUND);
    expect(errorOf(unknown.body).code).toBe(ErrorCode.NOT_FOUND);

    await call('put', base, manager, {
      items: [{ basket_item_id: itemIds[0], price: 5 }],
    }).expect(HttpStatus.FORBIDDEN);
    await call(
      'get',
      `/our-stores/${seed.ourSamarkand}/prices`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);

    await call('delete', `${base}/${itemIds[1]}`, superadmin).expect(
      HttpStatus.NO_CONTENT,
    );
    await call('delete', `${base}/${itemIds[1]}`, superadmin).expect(
      HttpStatus.NOT_FOUND,
    );
    await call(
      'post',
      `/our-stores/${seed.ourTashkent}/archive`,
      superadmin,
    ).expect(HttpStatus.OK);
    const archived = await call('put', base, superadmin, {
      items: [{ basket_item_id: itemIds[0], price: 5 }],
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(archived.body).code).toBe(ErrorCode.LOCATION_ARCHIVED);
  });

  async function seedBasketItems(): Promise<string[]> {
    const { db } = ctx.database;
    const [basket] = await db
      .insert(baskets)
      .values({ code: 'FIRST_PRICE', name: 'First Price' })
      .returning({ id: baskets.id });
    const [version] = await db
      .insert(basketVersions)
      .values({
        basketId: basket?.id ?? '',
        version: 1,
        status: BasketVersionStatus.Active,
      })
      .returning({ id: basketVersions.id });
    const items = await db
      .insert(skus)
      .values([
        { code: '104233', source: SkuSource.Xlsx, name: 'Молоко 1 л' },
        { code: '104234', source: SkuSource.Xlsx, name: 'Хлеб' },
      ])
      .returning({ id: skus.id });
    const rows = await db
      .insert(basketItems)
      .values(
        items.map((sku, index) => ({
          versionId: version?.id ?? '',
          skuId: sku.id,
          sortOrder: index,
        })),
      )
      .returning({ id: basketItems.id });
    return rows.map((row) => row.id);
  }
});
