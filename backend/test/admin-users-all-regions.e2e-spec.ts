import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { z } from 'zod';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { OfficeUserSchema } from '../src/modules/users/dto/user.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const USERS_PATH = '/api/v1/admin/users';
const REGIONS_PATH = '/api/v1/admin/regions';
const PASSWORD = 'All-regions-password-1';
const RegionListSchema = z.object({
  items: z.array(z.object({ id: z.string() })),
});

describe('Office staff with «all regions» (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  const http = () => request(ctx.app.getHttpServer());
  const call = (
    method: 'get' | 'post' | 'patch',
    path: string,
    cookie: string,
    body?: object,
  ) => {
    const req = http()
      [method](path)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN);
    return body === undefined ? req : req.send(body);
  };
  const regionIdsVisibleTo = async (cookie: string) =>
    RegionListSchema.parse(
      (await call('get', REGIONS_PATH, cookie).expect(HttpStatus.OK)).body,
    )
      .items.map((region) => region.id)
      .sort();

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('gives a manager every region, including one added later, and can be switched back', async () => {
    const allRegions = await regionIdsVisibleTo(superadmin);
    const created = OfficeUserSchema.parse(
      (
        await call('post', USERS_PATH, superadmin, {
          login: 'all.regions',
          full_name: 'Нодира Все регионы',
          email: 'all.regions@korzinka.test',
          role: 'manager',
          all_regions: true,
          password: PASSWORD,
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(created.all_regions).toBe(true);
    expect(created.regions.map((region) => region.id).sort()).toEqual(
      allRegions,
    );

    const added = z.object({ id: z.string() }).parse(
      (
        await call('post', REGIONS_PATH, superadmin, {
          code: 'uz-nw',
          name_ru: 'Новый регион',
          name_uz: 'Yangi hudud',
          name_en: 'New region',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    const manager = await loginAs(ctx.app, 'all.regions', PASSWORD);
    expect(await regionIdsVisibleTo(manager)).toEqual(
      [...allRegions, added.id].sort(),
    );

    const narrowed = OfficeUserSchema.parse(
      (
        await call('patch', `${USERS_PATH}/${created.id}`, superadmin, {
          all_regions: false,
          region_ids: [ctx.fixtures.regions.samarkand],
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(narrowed.all_regions).toBe(false);
    expect(narrowed.regions.map((region) => region.id)).toEqual([
      ctx.fixtures.regions.samarkand,
    ]);
    expect(await regionIdsVisibleTo(manager)).toEqual([
      ctx.fixtures.regions.samarkand,
    ]);
  });

  it('still requires regions when «all regions» is off', async () => {
    await call('post', USERS_PATH, superadmin, {
      login: 'no.regions',
      full_name: 'Без регионов',
      email: 'no.regions@korzinka.test',
      role: 'approver',
      password: PASSWORD,
    }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });
});
