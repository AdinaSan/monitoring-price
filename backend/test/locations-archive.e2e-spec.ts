import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog, stores } from '../src/database/schema';
import { AuditAction, AuditEntity } from '../src/modules/audit/audit.enums';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, errorOf, idOf, idsOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

describe('Locations: archive rules and regions (e2e, PGlite)', () => {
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

  it('returns store counts per region for RegionSelect', async () => {
    const { tashkent, samarkand } = ctx.fixtures.regions;
    const mine = await call('get', '/regions', manager).expect(HttpStatus.OK);
    expect(mine.body).toMatchObject({
      items: [
        {
          id: tashkent,
          code: 'UZ-TK',
          stores_count: 1,
          cities_count: 1,
          our_stores_count: 1,
        },
      ],
    });
    const all = await call('get', '/regions', superadmin).expect(HttpStatus.OK);
    expect(idsOf(all.body)).toEqual([tashkent, samarkand]);
    await call('get', '/regions?status=all', manager).expect(
      HttpStatus.FORBIDDEN,
    );
  });

  it('blocks archiving regions and cities with active stores', async () => {
    const city = await call(
      'post',
      `/cities/${seed.tashkentCity}/archive`,
      superadmin,
    ).expect(HttpStatus.CONFLICT);
    expect(errorOf(city.body)).toMatchObject({
      code: ErrorCode.LOCATION_IN_USE,
      details: { entity: 'city', active_stores: 1, active_our_stores: 1 },
    });
    const region = await call(
      'post',
      `/regions/${ctx.fixtures.regions.tashkent}/archive`,
      superadmin,
    ).expect(HttpStatus.CONFLICT);
    expect(errorOf(region.body)).toMatchObject({
      code: ErrorCode.LOCATION_IN_USE,
      details: { entity: 'region', active_stores: 1, active_our_stores: 1 },
    });
  });

  it('archives a chain with its stores without deleting rows and audits each', async () => {
    const archived = await call(
      'post',
      `/chains/${seed.makro}/archive`,
      superadmin,
    ).expect(HttpStatus.OK);
    expect(archived.body).toMatchObject({ stores_count: 0 });
    await call('post', `/chains/${seed.makro}/archive`, superadmin).expect(
      HttpStatus.OK,
    );
    const rows = await ctx.database.db
      .select({ id: stores.id, archivedAt: stores.archivedAt })
      .from(stores)
      .where(eq(stores.id, seed.tashkentShop));
    expect(rows[0]?.archivedAt).not.toBeNull();
    const audit = await ctx.database.db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entity, AuditEntity.Stores),
          eq(auditLog.action, AuditAction.Archive),
          eq(auditLog.entityId, seed.tashkentShop),
        ),
      );
    expect(audit).toHaveLength(1);
    const listed = await call(
      'get',
      '/stores?status=archived',
      superadmin,
    ).expect(HttpStatus.OK);
    expect(idsOf(listed.body)).toEqual([seed.tashkentShop]);
    await call('get', `/stores/${seed.tashkentShop}`, manager).expect(
      HttpStatus.NOT_FOUND,
    );
  });

  it('archives emptied city (our store archived first), refuses restore under archived parents', async () => {
    await call(
      'post',
      `/our-stores/${seed.ourTashkent}/archive`,
      superadmin,
    ).expect(HttpStatus.OK);
    await call(
      'post',
      `/cities/${seed.tashkentCity}/archive`,
      superadmin,
    ).expect(HttpStatus.OK);
    const restore = await call(
      'post',
      `/stores/${seed.tashkentShop}/restore`,
      superadmin,
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(restore.body).code).toBe(ErrorCode.LOCATION_ARCHIVED);
    await call(
      'post',
      `/regions/${ctx.fixtures.regions.tashkent}/archive`,
      superadmin,
    ).expect(HttpStatus.OK);
    await call(
      'post',
      `/cities/${seed.tashkentCity}/restore`,
      superadmin,
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('manages regions: create, duplicate code, update, archive, hide from managers', async () => {
    const body = {
      code: 'uz-fa',
      name_ru: 'Ферганская обл.',
      name_uz: 'Fargʻona v.',
      name_en: 'Fergana region',
    };
    const created = await call('post', '/regions', superadmin, body).expect(
      HttpStatus.CREATED,
    );
    expect(created.body).toMatchObject({ code: 'UZ-FA', stores_count: 0 });
    const duplicate = await call('post', '/regions', superadmin, body).expect(
      HttpStatus.CONFLICT,
    );
    expect(errorOf(duplicate.body).code).toBe(ErrorCode.REGION_CODE_TAKEN);
    const id = idOf(created.body);
    const updated = await call('patch', `/regions/${id}`, superadmin, {
      name_en: 'Fergana',
    }).expect(HttpStatus.OK);
    expect(updated.body).toMatchObject({ name_en: 'Fergana' });
    await call('post', `/regions/${id}/archive`, superadmin).expect(
      HttpStatus.OK,
    );
    const visible = await call('get', '/regions', superadmin).expect(
      HttpStatus.OK,
    );
    expect(idsOf(visible.body)).not.toContain(id);
    await call('post', `/regions/${id}/restore`, superadmin).expect(
      HttpStatus.OK,
    );
    await call('post', '/regions', manager, body).expect(HttpStatus.FORBIDDEN);
    await call('get', '/regions/not-a-uuid', manager).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  });
});
