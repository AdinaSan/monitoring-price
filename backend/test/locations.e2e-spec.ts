import { HttpStatus } from '@nestjs/common';
import { ChainKind } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { baskets, basketStores } from '../src/database/schema';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, errorOf, idOf, idsOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

describe('Locations: cities, chains, stores (e2e, PGlite)', () => {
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

  it('rejects duplicate city names and empty patches, updates translations', async () => {
    const duplicate = await call('post', '/cities', superadmin, {
      region_id: ctx.fixtures.regions.tashkent,
      name_ru: 'Ташкент',
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(duplicate.body).code).toBe(ErrorCode.LOCATION_NAME_TAKEN);
    const patched = await call(
      'patch',
      `/cities/${seed.tashkentCity}`,
      superadmin,
      { name_uz: 'Toşkent' },
    ).expect(HttpStatus.OK);
    expect(patched.body).toMatchObject({
      name_uz: 'Toşkent',
      stores_count: 1,
    });
    await call('patch', `/cities/${seed.tashkentCity}`, superadmin, {}).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  });

  it('filters chains by kind and search, rejects case-insensitive duplicates', async () => {
    const duplicate = await call('post', '/chains', superadmin, {
      name: 'MAKRO',
      kind: ChainKind.Chain,
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(duplicate.body).code).toBe(ErrorCode.LOCATION_NAME_TAKEN);
    const bazaars = await call('get', '/chains?kind=bazaar', manager).expect(
      HttpStatus.OK,
    );
    expect(idsOf(bazaars.body)).toEqual([seed.bazaar]);
    const found = await call('get', '/chains?q=mak', manager).expect(
      HttpStatus.OK,
    );
    expect(idsOf(found.body)).toEqual([seed.makro]);
  });

  it('lets any office role look up chains by ids, archived included', async () => {
    await call('get', '/chains?status=all', manager).expect(
      HttpStatus.FORBIDDEN,
    );
    const byIds = await call(
      'get',
      `/chains?status=all&ids=${seed.makro}`,
      manager,
    ).expect(HttpStatus.OK);
    expect(idsOf(byIds.body)).toEqual([seed.makro]);
  });

  it('lists stores with filters and pagination, shows bound baskets', async () => {
    for (const name of ['Makro Сергели', 'Makro Чиланзар']) {
      await call('post', '/stores', superadmin, {
        chain_id: seed.makro,
        city_id: seed.tashkentCity,
        name,
      }).expect(HttpStatus.CREATED);
    }
    const page = await call(
      'get',
      `/stores?chain_id=${seed.makro}&page=2&page_size=2`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(page.body).toMatchObject({
      items: [{ name: 'Makro Юнусабад' }],
      meta: { page: 2, page_size: 2, total: 3, total_pages: 2 },
    });
    const bazaarOnly = await call(
      'get',
      `/stores?kind=bazaar&region_id=${ctx.fixtures.regions.samarkand}&has_pair=false`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(idsOf(bazaarOnly.body)).toEqual([seed.samarkandBazaar]);
    const search = await call('get', '/stores?q=серг', superadmin).expect(
      HttpStatus.OK,
    );
    expect(search.body).toMatchObject({ items: [{ name: 'Makro Сергели' }] });

    const [basket] = await ctx.database.db
      .insert(baskets)
      .values({ code: 'KVI', name: 'KVI' })
      .returning({ id: baskets.id });
    await ctx.database.db
      .insert(basketStores)
      .values({ basketId: basket?.id ?? '', storeId: seed.tashkentShop });
    const detail = await call(
      'get',
      `/stores/${seed.tashkentShop}`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(detail.body).toMatchObject({
      region_id: ctx.fixtures.regions.tashkent,
      kind: 'chain',
      our_store: null,
      baskets_count: 1,
      baskets: [{ code: 'KVI' }],
    });
  });

  it('limits non-super reads to assigned regions and forbids writes', async () => {
    const list = await call('get', '/stores', manager).expect(HttpStatus.OK);
    expect(list.body).toMatchObject({ meta: { total: 3 } });
    const filtered = await call(
      'get',
      `/stores?region_id=${ctx.fixtures.regions.samarkand}`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);
    expect(errorOf(filtered.body).details).toMatchObject({
      reason: 'region_not_allowed',
    });
    await call('get', `/stores/${seed.samarkandBazaar}`, manager).expect(
      HttpStatus.FORBIDDEN,
    );
    await call(
      'get',
      `/cities?region_id=${ctx.fixtures.regions.samarkand}`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);
    const denied = await call('post', '/stores', manager, {
      chain_id: seed.makro,
      city_id: seed.tashkentCity,
      name: 'Не должен создаться',
    }).expect(HttpStatus.FORBIDDEN);
    expect(errorOf(denied.body).details).toMatchObject({
      reason: 'missing_permission',
    });
    await call('get', '/stores?status=all', manager).expect(
      HttpStatus.FORBIDDEN,
    );
  });

  it('creates a store for a foreign-region city only as superadmin', async () => {
    const created = await call('post', '/stores', superadmin, {
      chain_id: seed.makro,
      city_id: seed.samarkandCity,
      name: 'Makro Самарканд',
    }).expect(HttpStatus.CREATED);
    expect(idOf(created.body)).toBeDefined();
    await call('post', '/stores', superadmin, {
      chain_id: seed.makro,
      city_id: '0194a1b2-0000-7000-8000-00000000dead',
      name: 'Нет города',
    }).expect(HttpStatus.NOT_FOUND);
  });
});
