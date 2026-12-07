import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { SkuSource } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog } from '../src/database/schema';
import { AuditAction } from '../src/modules/audit/audit.enums';
import { CategorySchema } from '../src/modules/categories/dto/category.dto';
import { SkuPageSchema, SkuSchema } from '../src/modules/skus/dto/sku.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const SKUS = '/api/v1/admin/skus';
const CATEGORIES = '/api/v1/admin/categories';
const VALID_EAN = '4006381333931';

describe('Admin SKU catalog (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  let categoryId: string;
  const http = () => request(ctx.app.getHttpServer());
  const send = (
    method: 'post' | 'patch',
    path: string,
    body: object = {},
    cookie = superadmin,
  ) =>
    http()
      [method](path)
      .set(HttpHeader.Cookie, cookie)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send(body);
  const get = (path: string) =>
    http().get(path).set(HttpHeader.Cookie, superadmin);
  const page = async (query: string) =>
    SkuPageSchema.parse(
      (await get(`${SKUS}?${query}`).expect(HttpStatus.OK)).body,
    );

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
    categoryId = CategorySchema.parse(
      (
        await send('post', CATEGORIES, {
          sap_code: '10101',
          name_ru: 'Молочное',
          product_group: 'fresh',
        }).expect(HttpStatus.CREATED)
      ).body,
    ).id;
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('forbids the catalog for a manager', async () => {
    await http()
      .get(SKUS)
      .set(HttpHeader.Cookie, manager)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('creates manual SKUs with sequential M-codes and validates input', async () => {
    const first = SkuSchema.parse(
      (
        await send('post', SKUS, {
          name: 'Лук репчатый, развес',
          category_id: categoryId,
          pack_qty: 1,
          pack_unit: 'kg',
          spec: 'Жёлтый репчатый',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    const second = SkuSchema.parse(
      (
        await send('post', SKUS, { name: 'Яблоко', ean: VALID_EAN }).expect(
          HttpStatus.CREATED,
        )
      ).body,
    );
    expect(first).toMatchObject({ code: 'M-000001', source: SkuSource.Manual });
    expect(first.category?.sap_code).toBe('10101');
    expect(second.code).toBe('M-000002');

    for (const body of [
      { name: 'X', ean: '4006381333932' },
      { name: 'X', pack_qty: 0, pack_unit: 'kg' },
      { name: 'X', pack_qty: 1 },
      { name: 'X', category_id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a99' },
    ]) {
      const response = await send('post', SKUS, body).expect(
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
      expect(ErrorResponseSchema.parse(response.body).code).toBe(
        ErrorCode.VALIDATION_FAILED,
      );
    }
  });

  it('updates with merged pack validation, archives and restores', async () => {
    const created = SkuSchema.parse(
      (
        await send('post', SKUS, {
          name: 'Молоко',
          pack_qty: 1,
          pack_unit: 'l',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    await send('patch', `${SKUS}/${created.id}`, { pack_unit: null }).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    const updated = SkuSchema.parse(
      (
        await send('patch', `${SKUS}/${created.id}`, {
          pack_qty: 0.9,
          km_number: 3,
          category_id: categoryId,
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(updated).toMatchObject({
      pack_qty: 0.9,
      pack_unit: 'l',
      km_number: 3,
    });

    const archived = SkuSchema.parse(
      (
        await send('post', `${SKUS}/${created.id}/archive`).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(archived.archived_at).not.toBeNull();
    await send('patch', `${SKUS}/${created.id}`, { name: 'Х' }).expect(
      HttpStatus.CONFLICT,
    );
    expect((await page('q=Молоко')).meta.total).toBe(0);
    expect((await page('q=Молоко&archive=archived')).meta.total).toBe(1);
    await send('post', `${SKUS}/${created.id}/restore`).expect(HttpStatus.OK);
    expect((await page('q=Молоко')).meta.total).toBe(1);

    const actions = (
      await ctx.database.db
        .select({ action: auditLog.action })
        .from(auditLog)
        .where(eq(auditLog.entityId, created.id))
    ).map((row) => row.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        AuditAction.Create,
        AuditAction.Update,
        AuditAction.Archive,
        AuditAction.Restore,
      ]),
    );
  });

  it('searches, filters, sorts and paginates', async () => {
    expect((await page(`q=${VALID_EAN}`)).items.map((s) => s.name)).toEqual([
      'Яблоко',
    ]);
    expect((await page('q=M-000001')).meta.total).toBe(1);
    expect(
      (await page('source=manual&has_ean=false')).items.length,
    ).toBeGreaterThan(1);
    expect((await page('has_ean=true')).meta.total).toBe(1);
    expect((await page('product_group=fresh')).meta.total).toBeGreaterThan(0);
    expect(
      (await page(`category_id=${categoryId}`)).meta.total,
    ).toBeGreaterThan(0);
    const sorted = await page('sort=code&order=desc&page_size=2&page=1');
    expect(sorted.items).toHaveLength(2);
    expect(sorted.meta.total_pages).toBeGreaterThan(1);
    const [head, next] = sorted.items;
    expect((head?.code ?? '') > (next?.code ?? '')).toBe(true);
  });
});
