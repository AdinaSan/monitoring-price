import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { SkuSource } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog, skus } from '../src/database/schema';
import { AuditAction, AuditEntity } from '../src/modules/audit/audit.enums';
import {
  CategoryPageSchema,
  CategorySchema,
} from '../src/modules/categories/dto/category.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const PATH = '/api/v1/admin/categories';

describe('Admin categories (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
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
  const get = (path: string, cookie = superadmin) =>
    http().get(path).set(HttpHeader.Cookie, cookie);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('lets a manager read categories but not change them', async () => {
    await get(PATH, manager).expect(HttpStatus.OK);
    await send('post', PATH, { name_ru: 'Х' }, manager).expect(
      HttpStatus.FORBIDDEN,
    );
  });

  it('creates, filters, updates and audits categories', async () => {
    const created = CategorySchema.parse(
      (
        await send('post', PATH, {
          sap_code: '10101',
          name_ru: 'Молочное',
          name_en: 'Dairy',
          product_group: 'fresh',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(created).toMatchObject({ sap_code: '10101', sku_count: 0 });
    await send('post', PATH, {
      name_ru: 'Бакалея',
      product_group: 'dry',
    }).expect(HttpStatus.CREATED);

    const duplicate = ErrorResponseSchema.parse(
      (
        await send('post', PATH, {
          sap_code: '10101',
          name_ru: 'Дубль',
        }).expect(HttpStatus.CONFLICT)
      ).body,
    );
    expect(duplicate.code).toBe(ErrorCode.CATALOG_CODE_TAKEN);

    const byGroup = CategoryPageSchema.parse(
      (await get(`${PATH}?product_group=dry`).expect(HttpStatus.OK)).body,
    );
    expect(byGroup.items.map((item) => item.name_ru)).toEqual(['Бакалея']);
    const search = CategoryPageSchema.parse(
      (await get(`${PATH}?q=dairy`).expect(HttpStatus.OK)).body,
    );
    expect(search.meta.total).toBe(1);

    const updated = CategorySchema.parse(
      (
        await send('patch', `${PATH}/${created.id}`, {
          name_uz: 'Sut',
          product_group: null,
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(updated).toMatchObject({ name_uz: 'Sut', product_group: null });
    const [entry] = await ctx.database.db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entityId, created.id),
          eq(auditLog.action, AuditAction.Update),
        ),
      );
    expect(entry?.entity).toBe(AuditEntity.Categories);
  });

  it('refuses to archive a category with active SKUs, then archives and restores', async () => {
    const category = CategorySchema.parse(
      (
        await send('post', PATH, { name_ru: 'Масла' }).expect(
          HttpStatus.CREATED,
        )
      ).body,
    );
    const [sku] = await ctx.database.db
      .insert(skus)
      .values({
        code: 'T-1',
        source: SkuSource.Xlsx,
        name: 'Масло 1 л',
        categoryId: category.id,
      })
      .returning({ id: skus.id });
    const blocked = ErrorResponseSchema.parse(
      (
        await send('post', `${PATH}/${category.id}/archive`).expect(
          HttpStatus.CONFLICT,
        )
      ).body,
    );
    expect(blocked.code).toBe(ErrorCode.CATEGORY_HAS_SKUS);

    await ctx.database.db
      .update(skus)
      .set({ archivedAt: new Date() })
      .where(eq(skus.id, sku?.id ?? ''));
    const archived = CategorySchema.parse(
      (
        await send('post', `${PATH}/${category.id}/archive`).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(archived.archived_at).not.toBeNull();
    await send('patch', `${PATH}/${category.id}`, { name_ru: 'Х' }).expect(
      HttpStatus.CONFLICT,
    );
    const hidden = CategoryPageSchema.parse(
      (await get(`${PATH}?q=Масла`).expect(HttpStatus.OK)).body,
    );
    expect(hidden.meta.total).toBe(0);
    const restored = CategorySchema.parse(
      (
        await send('post', `${PATH}/${category.id}/restore`).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(restored.archived_at).toBeNull();
  });
});
