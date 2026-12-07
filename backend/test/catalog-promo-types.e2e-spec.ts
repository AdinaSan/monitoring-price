import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  PromoDeleteResultSchema,
  PromoTypeListSchema,
  PromoTypeSchema,
} from '../src/modules/promo-types/dto/promo-type.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const PATH = '/api/v1/admin/promo-types';

describe('Admin promo types (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  const http = () => request(ctx.app.getHttpServer());
  const send = (
    method: 'post' | 'patch' | 'put' | 'delete',
    path: string,
    body: object = {},
    cookie = superadmin,
  ) =>
    http()
      [method](path)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send(body);
  const list = async (query = '') =>
    PromoTypeListSchema.parse(
      (
        await http()
          .get(`${PATH}${query}`)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    ).items;
  const create = async (body: object) =>
    PromoTypeSchema.parse(
      (await send('post', PATH, body).expect(HttpStatus.CREATED)).body,
    );
  const names = { name_ru: 'А', name_uz: 'A', name_en: 'A' };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('forbids promo types for a manager', async () => {
    await http()
      .get(PATH)
      .set(HttpHeader.Cookie, manager)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('creates, validates the N+M mechanic and updates', async () => {
    const one = await create({
      ...names,
      name_ru: '1+1',
      index_rule: 'count',
      paid_qty: 1,
      free_qty: 1,
      input_fields: ['promo_until'],
    });
    expect(one).toMatchObject({
      sort_order: 0,
      is_visible: true,
      is_system: false,
    });
    expect(one.code).toMatch(/^promo_[0-9a-f]{8}$/);

    for (const body of [
      { ...names, index_rule: 'count', paid_qty: 1 },
      { ...names, index_rule: 'count', paid_qty: 0, free_qty: 1 },
      {
        ...names,
        index_rule: 'count',
        input_fields: ['promo_until', 'promo_until'],
      },
      { ...names, index_rule: 'bogus' },
    ]) {
      await send('post', PATH, body).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    }

    const updated = PromoTypeSchema.parse(
      (
        await send('patch', `${PATH}/${one.id}`, {
          index_rule: 'separate',
          is_visible: false,
          paid_qty: null,
          free_qty: null,
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(updated).toMatchObject({
      index_rule: 'separate',
      is_visible: false,
      paid_qty: null,
    });
    await send('patch', `${PATH}/${one.id}`, { paid_qty: 2 }).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  });

  it('rejects a taken code', async () => {
    await create({ ...names, code: 'basket_discount', index_rule: 'exclude' });
    const response = await send('post', PATH, {
      ...names,
      code: 'basket_discount',
      index_rule: 'exclude',
    }).expect(HttpStatus.CONFLICT);
    expect(ErrorResponseSchema.parse(response.body).code).toBe(
      ErrorCode.CATALOG_CODE_TAKEN,
    );
  });

  it('reorders, protects built-in types and deletes unused ones', async () => {
    const other = await create({
      ...names,
      code: 'other',
      index_rule: 'exclude',
    });
    const before = await list();
    const ids = before.map((item) => item.id).reverse();
    const after = PromoTypeListSchema.parse(
      (await send('put', `${PATH}/order`, { ids }).expect(HttpStatus.OK)).body,
    ).items;
    expect(after.map((item) => item.id)).toEqual(ids);
    expect(after.map((item) => item.sort_order)).toEqual(
      ids.map((_id, index) => index),
    );

    const stale = await send('put', `${PATH}/order`, {
      ids: ids.slice(1),
    }).expect(HttpStatus.CONFLICT);
    expect(ErrorResponseSchema.parse(stale.body).code).toBe(ErrorCode.CONFLICT);

    const protectedResponse = await send(
      'delete',
      `${PATH}/${other.id}`,
    ).expect(HttpStatus.CONFLICT);
    expect(ErrorResponseSchema.parse(protectedResponse.body).code).toBe(
      ErrorCode.CATALOG_ITEM_PROTECTED,
    );

    const removable = await create({ ...names, index_rule: 'exclude' });
    const result = PromoDeleteResultSchema.parse(
      (await send('delete', `${PATH}/${removable.id}`).expect(HttpStatus.OK))
        .body,
    );
    expect(result.outcome).toBe('deleted');
    await http()
      .get(`${PATH}/${removable.id}`)
      .set(HttpHeader.Cookie, superadmin)
      .expect(HttpStatus.NOT_FOUND);
  });
});
