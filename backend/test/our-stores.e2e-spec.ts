import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, errorOf, idsOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

describe('Our stores and pairs (e2e, PGlite)', () => {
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

  it('normalizes codes, rejects duplicates and scopes reads by region', async () => {
    const detail = await call(
      'get',
      `/our-stores/${seed.ourTashkent}`,
      manager,
    ).expect(HttpStatus.OK);
    expect(detail.body).toMatchObject({
      code: 'K097',
      region_id: ctx.fixtures.regions.tashkent,
      paired_stores: [],
    });
    const duplicate = await call('post', '/our-stores', superadmin, {
      code: 'K097',
      name: 'Дубль',
      city_id: seed.tashkentCity,
    }).expect(HttpStatus.CONFLICT);
    expect(errorOf(duplicate.body)).toMatchObject({
      code: ErrorCode.LOCATION_NAME_TAKEN,
      details: { entity: 'our_store', field: 'code' },
    });
    await call('post', '/our-stores', superadmin, {
      code: 'К097',
      name: 'Кириллица',
      city_id: seed.tashkentCity,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const mine = await call('get', '/our-stores', manager).expect(
      HttpStatus.OK,
    );
    expect(idsOf(mine.body)).toEqual([seed.ourTashkent]);
    await call('get', `/our-stores/${seed.ourSamarkand}`, manager).expect(
      HttpStatus.FORBIDDEN,
    );
    await call('post', '/our-stores', manager, {
      code: 'K999',
      name: 'Нельзя',
      city_id: seed.tashkentCity,
    }).expect(HttpStatus.FORBIDDEN);
  });

  it('pairs a store with our store only inside one region', async () => {
    const across = await call(
      'put',
      `/stores/${seed.tashkentShop}/our-store`,
      superadmin,
      { our_store_id: seed.ourSamarkand },
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(across.body)).toMatchObject({
      code: ErrorCode.STORE_PAIR_REGION_MISMATCH,
      details: { our_store_id: seed.ourSamarkand },
    });
    await call('post', '/stores', superadmin, {
      chain_id: seed.makro,
      city_id: seed.tashkentCity,
      name: 'Makro Сергели',
      our_store_id: seed.ourSamarkand,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);

    const paired = await call(
      'put',
      `/stores/${seed.tashkentShop}/our-store`,
      superadmin,
      { our_store_id: seed.ourTashkent },
    ).expect(HttpStatus.OK);
    expect(paired.body).toMatchObject({
      our_store: { id: seed.ourTashkent, code: 'K097' },
    });
    await call('put', `/stores/${seed.tashkentShop}/our-store`, superadmin, {
      our_store_id: seed.ourTashkent,
    }).expect(HttpStatus.OK);
    await call('put', `/stores/${seed.samarkandBazaar}/our-store`, superadmin, {
      our_store_id: seed.ourSamarkand,
    }).expect(HttpStatus.OK);

    const ourStore = await call(
      'get',
      `/our-stores/${seed.ourTashkent}`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(ourStore.body).toMatchObject({
      paired_stores_count: 1,
      paired_stores: [{ id: seed.tashkentShop, kind: 'chain' }],
    });
    const withPair = await call(
      'get',
      '/stores?has_pair=true&kind=bazaar',
      superadmin,
    ).expect(HttpStatus.OK);
    expect(idsOf(withPair.body)).toEqual([seed.samarkandBazaar]);
    const noPairs = await call(
      'get',
      '/our-stores?has_pairs=false',
      superadmin,
    ).expect(HttpStatus.OK);
    expect(idsOf(noPairs.body)).toEqual([]);
  });

  it('protects pairs when archiving or moving our store', async () => {
    const archive = await call(
      'post',
      `/our-stores/${seed.ourTashkent}/archive`,
      superadmin,
    ).expect(HttpStatus.CONFLICT);
    expect(errorOf(archive.body)).toMatchObject({
      code: ErrorCode.LOCATION_IN_USE,
      details: { entity: 'our_store', active_paired_stores: 1 },
    });
    const move = await call(
      'patch',
      `/our-stores/${seed.ourTashkent}`,
      superadmin,
      { city_id: seed.samarkandCity },
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(move.body)).toMatchObject({
      code: ErrorCode.STORE_PAIR_REGION_MISMATCH,
      details: { store_ids: [seed.tashkentShop] },
    });
    await call('patch', `/stores/${seed.tashkentShop}`, superadmin, {
      city_id: seed.samarkandCity,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);

    const unpaired = await call(
      'delete',
      `/stores/${seed.tashkentShop}/our-store`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(unpaired.body).toMatchObject({ our_store: null });
    await call(
      'delete',
      `/stores/${seed.tashkentShop}/our-store`,
      superadmin,
    ).expect(HttpStatus.OK);
  });
});
