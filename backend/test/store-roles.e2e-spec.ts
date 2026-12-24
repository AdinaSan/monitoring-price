import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { ChainKind, ReserveMode, StoreRole } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog, stores } from '../src/database/schema';
import { AuditEntity } from '../src/modules/audit/audit.enums';
import { StoreDetailSchema } from '../src/modules/locations/stores/dto/store.dto';
import { StoreRoleReason } from '../src/modules/locations/stores/store-role.keeper';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, errorOf, idOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

const RESERVE = {
  role: StoreRole.Reserve,
  reserve_mode: ReserveMode.MissingOnly,
};
const PRIMARY = { role: StoreRole.Primary, reserve_mode: null };

describe('Store role rules: one primary per competitor and region (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let cookie: string;
  let seed: LocationsFixture;
  const call = adminHttp(() => ctx);

  const newChain = async (name: string, prices_differ = false) =>
    idOf(
      (
        await call('post', '/chains', cookie, {
          name,
          kind: ChainKind.Chain,
          prices_differ,
        }).expect(HttpStatus.CREATED)
      ).body,
    );
  const newStore = async (
    chainId: string,
    name: string,
    cityId = seed.tashkentCity,
  ) =>
    StoreDetailSchema.parse(
      (
        await call('post', '/stores', cookie, {
          chain_id: chainId,
          city_id: cityId,
          name,
        }).expect(HttpStatus.CREATED)
      ).body,
    );
  const store = async (id: string) =>
    StoreDetailSchema.parse(
      (await call('get', `/stores/${id}`, cookie).expect(HttpStatus.OK)).body,
    );
  const patchChain = (id: string, body: object) =>
    call('patch', `/chains/${id}`, cookie, body);
  const reasonsOf = async (storeId: string) => {
    const rows = await ctx.database.db
      .select({ diff: auditLog.diff })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entity, AuditEntity.Stores),
          eq(auditLog.entityId, storeId),
        ),
      );
    return JSON.stringify(rows);
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    cookie = await loginAs(ctx.app, LOGINS.superadmin);
    seed = await seedLocations(call, cookie, ctx.fixtures.regions);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('the second store in a region is created as a reserve, in another region — primary', async () => {
    const chain = await newChain('Baraka');
    expect(await newStore(chain, 'A')).toMatchObject(PRIMARY);
    expect(await newStore(chain, 'B')).toMatchObject(RESERVE);
    expect(await newStore(chain, 'C', seed.samarkandCity)).toMatchObject(
      PRIMARY,
    );
  });

  it('after the primary is archived a new store becomes primary; the restored one — reserve', async () => {
    const chain = await newChain('Olma');
    const first = await newStore(chain, 'A');
    await call('post', `/stores/${first.id}/archive`, cookie).expect(
      HttpStatus.OK,
    );
    expect(await newStore(chain, 'B')).toMatchObject(PRIMARY);
    await call('post', `/stores/${first.id}/restore`, cookie).expect(
      HttpStatus.OK,
    );
    expect(await store(first.id)).toMatchObject(RESERVE);
    expect(await reasonsOf(first.id)).toContain(StoreRoleReason.Restored);
  });

  it('prices differ: every store is primary, a reserve role is rejected, nobody is demoted', async () => {
    const chain = await newChain('Havas', true);
    const first = await newStore(chain, 'A');
    const second = await newStore(chain, 'B');
    expect(first).toMatchObject(PRIMARY);
    expect(second).toMatchObject(PRIMARY);
    await call('put', `/stores/${second.id}/role`, cookie, PRIMARY_REQUEST);
    expect(await store(first.id)).toMatchObject(PRIMARY);
    const denied = await call('put', `/stores/${second.id}/role`, cookie, {
      role: StoreRole.Reserve,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(denied.body)).toMatchObject({
      code: ErrorCode.VALIDATION_FAILED,
      details: { fields: [{ path: 'role' }] },
    });
  });

  it('flag off keeps the earliest primary per region, flag on promotes the reserves; both audited', async () => {
    const chain = await newChain('Ofelos', true);
    const first = await newStore(chain, 'Я — создан первым');
    const second = await newStore(chain, 'А — создан вторым');
    const other = await newStore(chain, 'Самарканд', seed.samarkandCity);

    const off = await patchChain(chain, { prices_differ: false }).expect(
      HttpStatus.OK,
    );
    expect(off.body).toMatchObject({ prices_differ: false });
    expect(await store(first.id)).toMatchObject(PRIMARY);
    expect(await store(second.id)).toMatchObject(RESERVE);
    expect(await store(other.id)).toMatchObject(PRIMARY);
    expect(await reasonsOf(second.id)).toContain(
      StoreRoleReason.PricesDifferOff,
    );

    await patchChain(chain, { prices_differ: true }).expect(HttpStatus.OK);
    expect(await store(second.id)).toMatchObject(PRIMARY);
    expect(await reasonsOf(second.id)).toContain(
      StoreRoleReason.PricesDifferOn,
    );
  });

  it('the flag is not for bazaars: rejected on create and update, reset when a chain becomes one', async () => {
    await call('post', '/chains', cookie, {
      name: 'Сергели базар',
      kind: ChainKind.Bazaar,
      prices_differ: true,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const update = await patchChain(seed.bazaar, {
      prices_differ: true,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(update.body)).toMatchObject({
      code: ErrorCode.VALIDATION_FAILED,
      details: { fields: [{ path: 'prices_differ' }] },
    });
    const chain = await newChain('Станет базаром', true);
    await newStore(chain, 'A');
    const second = await newStore(chain, 'B');
    const changed = await patchChain(chain, { kind: ChainKind.Bazaar }).expect(
      HttpStatus.OK,
    );
    expect(changed.body).toMatchObject({
      kind: 'bazaar',
      prices_differ: false,
    });
    expect(await store(second.id)).toMatchObject(RESERVE);
  });

  it('moving a store to another region or chain re-evaluates its role', async () => {
    const chain = await newChain('Korzina');
    await newStore(chain, 'A');
    const reserve = await newStore(chain, 'B');
    const samarkand = await newStore(chain, 'C', seed.samarkandCity);
    const move = (id: string, body: object) =>
      call('patch', `/stores/${id}`, cookie, body).expect(HttpStatus.OK);

    expect(
      (await move(samarkand.id, { city_id: seed.tashkentCity })).body,
    ).toMatchObject(RESERVE);
    expect(
      (await move(reserve.id, { city_id: seed.samarkandCity })).body,
    ).toMatchObject(PRIMARY);
    const target = await newChain('Korzina 2');
    await newStore(target, 'A', seed.samarkandCity);
    expect((await move(reserve.id, { chain_id: target })).body).toMatchObject(
      RESERVE,
    );
    expect((await move(reserve.id, { name: 'B2' })).body).toMatchObject({
      name: 'B2',
      ...RESERVE,
    });
  });

  it('old data with two primaries is fixed by choosing one of them', async () => {
    const chain = await newChain('Старая сеть');
    const first = await newStore(chain, 'A');
    const second = await newStore(chain, 'B');
    await ctx.database.db
      .update(stores)
      .set({ role: StoreRole.Primary, reserveMode: null })
      .where(eq(stores.id, second.id));
    await call(
      'put',
      `/stores/${second.id}/role`,
      cookie,
      PRIMARY_REQUEST,
    ).expect(HttpStatus.OK);
    expect(await store(first.id)).toMatchObject(RESERVE);
    expect(await store(second.id)).toMatchObject(PRIMARY);
  });

  it('parallel creations never give two primaries', async () => {
    const chain = await newChain('Параллельная');
    const created = await Promise.all(
      ['A', 'B', 'C'].map((name) => newStore(chain, name)),
    );
    expect(
      created.filter((item) => item.role === StoreRole.Primary),
    ).toHaveLength(1);
  });
});

const PRIMARY_REQUEST = { role: StoreRole.Primary };
