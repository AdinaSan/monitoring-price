import { HttpStatus } from '@nestjs/common';
import { ChainKind, StoreRole } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  CompetitorPageSchema,
  CompetitorSchema,
} from '../src/modules/locations/competitors/dto/competitor.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

describe('Competitors with their stores (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  let seed: LocationsFixture;
  const call = adminHttp(() => ctx);

  const list = async (query = '', cookie = superadmin) =>
    CompetitorPageSchema.parse(
      (await call('get', `/competitors${query}`, cookie).expect(HttpStatus.OK))
        .body,
    );
  const names = async (query: string, cookie?: string) =>
    (await list(query, cookie)).items.map((item) => [
      item.name,
      item.stores.map((store) => store.name),
    ]);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
    seed = await seedLocations(call, superadmin, ctx.fixtures.regions);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('creates a competitor with stores in one request; roles follow the order', async () => {
    const created = CompetitorSchema.parse(
      (
        await call('post', '/competitors', superadmin, {
          name: 'Baraka',
          kind: ChainKind.Chain,
          stores: [
            { city_id: seed.tashkentCity, name: 'Чиланзар', address: 'ул. 1' },
            { city_id: seed.tashkentCity, name: 'Юнусабад' },
            { city_id: seed.samarkandCity, name: 'Регистан' },
          ],
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(created).toMatchObject({ prices_differ: false, stores_matched: 3 });
    expect(created.stores.map((store) => [store.name, store.role])).toEqual([
      ['Чиланзар', StoreRole.Primary],
      ['Юнусабад', StoreRole.Reserve],
      ['Регистан', StoreRole.Primary],
    ]);
    expect(
      created.primary_regions.map((region) => region.stores_count),
    ).toEqual([1, 1]);
  });

  it('adds stores to an existing competitor', async () => {
    const updated = await call(
      'post',
      `/competitors/${seed.makro}/stores`,
      superadmin,
      { stores: [{ city_id: seed.tashkentCity, name: 'Makro Сергели' }] },
    ).expect(HttpStatus.CREATED);
    expect(updated.body).toMatchObject({
      stores_matched: 2,
      stores: [
        { name: 'Makro Сергели', role: StoreRole.Reserve },
        { name: 'Makro Юнусабад', role: StoreRole.Primary },
      ],
    });
  });

  it('a failing store cancels the whole request and is named by its index', async () => {
    const failed = await call('post', '/competitors', superadmin, {
      name: 'Не создастся',
      kind: ChainKind.Bazaar,
      stores: [
        { city_id: seed.tashkentCity, name: 'Первый' },
        {
          city_id: seed.tashkentCity,
          name: 'Второй',
          our_store_id: seed.ourSamarkand,
        },
      ],
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(failed.body)).toMatchObject({
      code: ErrorCode.STORE_PAIR_REGION_MISMATCH,
      details: { store_index: 1 },
    });
    expect((await list(`?q=${encodeURIComponent('Не созда')}`)).items).toEqual(
      [],
    );
  });

  it('a taken name rolls back the stores too; bad input is rejected', async () => {
    const before = (await list()).meta.total;
    const taken = await call('post', '/competitors', superadmin, {
      name: 'MAKRO',
      kind: ChainKind.Chain,
      stores: [{ city_id: seed.tashkentCity, name: 'Лишний' }],
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(taken.body).code).toBe(ErrorCode.LOCATION_NAME_TAKEN);
    expect(await names(`?q=${encodeURIComponent('Лишний')}`)).toEqual([]);
    const store = { city_id: seed.tashkentCity, name: 'A' };
    const bodies = [
      { name: 'X', kind: ChainKind.Chain, stores: [] },
      {
        name: 'X',
        kind: ChainKind.Chain,
        stores: [store, { ...store, name: 'a' }],
      },
      {
        name: 'X',
        kind: ChainKind.Bazaar,
        prices_differ: true,
        stores: [store],
      },
    ];
    for (const body of bodies) {
      const response = await call('post', '/competitors', superadmin, body);
      expect(errorOf(response.body).code).toBe(ErrorCode.VALIDATION_FAILED);
    }
    expect((await list()).meta.total).toBe(before);
  });

  it('filters: name of the competitor keeps all its stores, a store name — only that store', async () => {
    expect(await names('?q=makr')).toEqual([
      ['Makro', ['Makro Сергели', 'Makro Юнусабад']],
    ]);
    expect(await names(`?q=${encodeURIComponent('серг')}`)).toEqual([
      ['Makro', ['Makro Сергели']],
    ]);
    expect(await names('?kind=bazaar')).toEqual([
      ['Чиланзарский базар', ['Сиёб']],
    ]);
    expect(await names(`?region_id=${ctx.fixtures.regions.samarkand}`)).toEqual(
      [
        ['Baraka', ['Регистан']],
        ['Чиланзарский базар', ['Сиёб']],
      ],
    );
    expect(await names('?has_pair=true')).toEqual([]);
  });

  it('shows competitors without stores and paginates by competitor', async () => {
    await call('post', '/chains', superadmin, {
      name: 'Пустая сеть',
      kind: ChainKind.Chain,
    }).expect(HttpStatus.CREATED);
    const page = await list('?page=2&page_size=2');
    expect(page.meta).toMatchObject({ total: 4, total_pages: 2 });
    expect(page.items.map((item) => [item.name, item.stores_matched])).toEqual([
      ['Пустая сеть', 0],
      ['Чиланзарский базар', 1],
    ]);
  });

  it('archived stores are shown under their active competitor', async () => {
    await call('post', `/stores/${seed.tashkentShop}/archive`, superadmin);
    expect(await names('?status=archived')).toEqual([
      ['Makro', ['Makro Юнусабад']],
    ]);
    expect(await names('?q=makr')).toEqual([['Makro', ['Makro Сергели']]]);
  });

  it('a manager sees only stores of own regions and cannot write', async () => {
    const visible = await list('', manager);
    const regions = visible.items.flatMap((item) => [
      ...item.stores.map((store) => store.region_id),
      ...item.primary_regions.map((region) => region.region_id),
    ]);
    expect(new Set(regions)).toEqual(new Set([ctx.fixtures.regions.tashkent]));
    await call(
      'get',
      `/competitors?region_id=${ctx.fixtures.regions.samarkand}`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);
    await call('get', '/competitors?status=all', manager).expect(
      HttpStatus.FORBIDDEN,
    );
    await call('post', '/competitors', manager, {
      name: 'Чужая',
      kind: ChainKind.Chain,
      stores: [{ city_id: seed.tashkentCity, name: 'A' }],
    }).expect(HttpStatus.FORBIDDEN);
  });
});
