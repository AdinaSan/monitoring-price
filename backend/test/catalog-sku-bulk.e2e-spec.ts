import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { PackUnit, SkuSource } from '../src/common/enums';
import type { ActorContext } from '../src/common/http/actor-context';
import { SkuPageSchema } from '../src/modules/skus/dto/sku.dto';
import type { SkuRowInput } from '../src/modules/skus/dto/sku-row-input.dto';
import { SkuBulkService } from '../src/modules/skus/sku-bulk.service';
import { SkuRowAction } from '../src/modules/skus/sku-bulk.types';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const VALID_EAN = '4006381333931';

const row = (code: string, extra: Partial<SkuRowInput> = {}): SkuRowInput => ({
  code,
  source: SkuSource.Xlsx,
  name: `SKU ${code}`,
  ...extra,
});

describe('SKU bulk API for the xlsx importer (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let bulk: SkuBulkService;
  const actor = (): ActorContext => ({
    actorId: ctx.fixtures.users.superadmin,
    ip: null,
    userAgent: null,
    requestId: null,
  });
  const find = async (query: string) =>
    SkuPageSchema.parse(
      (
        await request(ctx.app.getHttpServer())
          .get(`/api/v1/admin/skus?q=${query}`)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    bulk = ctx.app.get(SkuBulkService);
    await request(ctx.app.getHttpServer())
      .post('/api/v1/admin/categories')
      .set(HttpHeader.Cookie, superadmin)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send({ sap_code: '10101', name_ru: 'Молочное' })
      .expect(HttpStatus.CREATED);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('reports per-row errors without writing, then applies valid rows on request', async () => {
    const good = row('104233', {
      category_sap_code: '10101',
      ean: VALID_EAN,
      pack_qty: 0.9,
      pack_unit: PackUnit.Liter,
    });
    const rows = [
      good,
      row('104233'),
      row('M-000009'),
      row('104234', { category_sap_code: '99999' }),
      row('104235', { ean: '123' }),
    ];
    const reports = await bulk.validateRows(rows);
    expect(reports.map((report) => report.action)).toEqual([
      SkuRowAction.Create,
      SkuRowAction.Invalid,
      SkuRowAction.Invalid,
      SkuRowAction.Invalid,
      SkuRowAction.Invalid,
    ]);
    expect(reports[1]?.errors[0]?.code).toBe('duplicate_in_file');
    expect(reports[3]?.errors[0]?.code).toBe('category_not_found');

    const blocked = await bulk.upsertMany(rows, actor());
    expect(blocked).toMatchObject({ applied: false, invalid: 4, created: 0 });
    expect((await find('104233')).meta.total).toBe(0);

    const partial = await bulk.upsertMany(rows, actor(), { skipInvalid: true });
    expect(partial).toMatchObject({ applied: true, created: 1, invalid: 4 });
    expect((await find('104233')).items[0]).toMatchObject({
      source: SkuSource.Xlsx,
      ean: VALID_EAN,
    });
  });

  it('updates by code, keeps fields that were not provided and skips unchanged rows', async () => {
    const good = row('104233', {
      category_sap_code: '10101',
      ean: VALID_EAN,
      pack_qty: 0.9,
      pack_unit: PackUnit.Liter,
    });
    const same = await bulk.upsertMany([good, row('104236')], actor());
    expect(same).toMatchObject({ created: 1, updated: 0, unchanged: 1 });

    const renamed = await bulk.upsertMany(
      [row('104233', { name: 'Кефир 2,5% 0,9 л' })],
      actor(),
    );
    expect(renamed.updated).toBe(1);
    expect((await find('104233')).items[0]).toMatchObject({
      name: 'Кефир 2,5% 0,9 л',
      ean: VALID_EAN,
      pack_unit: PackUnit.Liter,
    });
  });
});
