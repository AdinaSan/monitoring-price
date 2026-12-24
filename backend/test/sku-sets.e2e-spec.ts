import { HttpStatus } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { SkuSet, SkuSource } from '../src/common/enums';
import type { XlsxRow } from '../src/common/xlsx/xlsx.types';
import {
  auditLog,
  skuSales,
  skuStorePrices,
  skus,
} from '../src/database/schema';
import { AuditAction } from '../src/modules/audit/audit.enums';
import { SkuImportSessionSchema } from '../src/modules/sku-import/dto/sku-import.dto';
import { SkuPageSchema, SkuSchema } from '../src/modules/skus/dto/sku.dto';
import { SkuSetsOverviewSchema } from '../src/modules/skus/dto/sku-sets.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { type AdminClient, adminClient } from './utils/admin-client';
import { adminHttp } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { seedLocations } from './utils/locations-setup';
import { uploadFile } from './utils/multipart';
import { xlsxOf } from './utils/xlsx-files';

const HEADER = ['Сап код', 'Наименование SKU', 'Набор'];

describe('SKU sets (Q-61, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let cookie: string;
  let admin: AdminClient;

  const session = (body: unknown) => SkuImportSessionSchema.parse(body);
  const check = async (rows: XlsxRow[]) =>
    session(
      (
        await uploadFile(ctx.app, cookie, '/skus/imports', {
          content: await xlsxOf(rows),
          name: 'sets.xlsx',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
  const apply = async (rows: XlsxRow[]) => {
    const created = await check(rows);
    await admin.post(`/skus/imports/${created.id}/apply`).expect(HttpStatus.OK);
    return created;
  };
  const list = async (query: string) =>
    SkuPageSchema.parse(
      (await admin.get(`/skus?sort=code&${query}`).expect(HttpStatus.OK)).body,
    ).items;
  const setsOf = async (code: string) => (await list(`q=${code}`))[0]?.sets;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    cookie = await loginAs(ctx.app, LOGINS.superadmin);
    admin = adminClient(ctx.app, cookie);
    await ctx.database.db.insert(skus).values([
      {
        code: '900001',
        source: SkuSource.Xlsx,
        name: 'Вода 1л',
        sets: [SkuSet.Kvi],
      },
      {
        code: '900002',
        source: SkuSource.Xlsx,
        name: 'Сок 1л',
        sets: [SkuSet.Kvi, SkuSet.Top],
      },
      { code: '900003', source: SkuSource.Xlsx, name: 'Чай 100г' },
    ]);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('an unknown set is a cell error', async () => {
    const created = await check([HEADER, ['900001', 'Вода 1л', 'KVI, ABC']]);
    expect(created.can_apply).toBe(false);
    expect(created.rows.items[0]?.issues[0]).toMatchObject({
      code: 'invalid_value',
      column: 'sets',
      cell: 'C2',
      params: { value: 'ABC' },
    });
  });

  it('shows added, removed and kept before applying; an empty cell changes nothing', async () => {
    const rows: XlsxRow[] = [
      HEADER,
      ['900001', 'Вода 1л', 'top; First Price'],
      ['900002', 'Сок 1л', null],
      ['900003', 'Чай 100г', 'KVI'],
      ['900004', 'Кофе 95г', 'kvi'],
    ];
    const created = await check(rows);
    expect(created.set_changes).toEqual([
      { set: SkuSet.Kvi, added: 2, removed: 1, kept: 1 },
      { set: SkuSet.Skvi, added: 0, removed: 0, kept: 0 },
      { set: SkuSet.Top, added: 1, removed: 0, kept: 1 },
      { set: SkuSet.FirstPrice, added: 1, removed: 0, kept: 0 },
    ]);
    expect(await setsOf('900001')).toEqual([SkuSet.Kvi]);
    await admin.post(`/skus/imports/${created.id}/apply`).expect(HttpStatus.OK);
    expect(await setsOf('900001')).toEqual([SkuSet.Top, SkuSet.FirstPrice]);
    expect(await setsOf('900002')).toEqual([SkuSet.Kvi, SkuSet.Top]);
    expect(await setsOf('900004')).toEqual([SkuSet.Kvi]);

    const [audit] = await ctx.database.db
      .select({ diff: auditLog.diff })
      .from(auditLog)
      .where(eq(auditLog.action, AuditAction.Import))
      .orderBy(desc(auditLog.createdAt))
      .limit(1);
    expect(audit?.diff).toMatchObject({
      sets: { kvi: { added: 2, removed: 1 } },
    });
    const repeat = await check(rows);
    expect(repeat.counts).toMatchObject({ unchanged: 4, update: 0 });
  });

  it('without the column the sets stay', async () => {
    const created = await apply([
      HEADER.slice(0, 2),
      ['900002', 'Сок яблочный 1л'],
    ]);
    expect(created.set_changes).toBeNull();
    expect(await setsOf('900002')).toEqual([SkuSet.Kvi, SkuSet.Top]);
  });

  it('filters by set and edits sets in the card with audit', async () => {
    expect((await list('set=kvi')).map((sku) => sku.code)).toEqual([
      '900002',
      '900003',
      '900004',
    ]);
    const manual = SkuSchema.parse(
      (
        await admin
          .post('/skus', { name: 'Лук', sets: ['top', 'kvi', 'top'] })
          .expect(HttpStatus.CREATED)
      ).body,
    );
    expect(manual.sets).toEqual([SkuSet.Kvi, SkuSet.Top]);
    const cleared = SkuSchema.parse(
      (
        await admin
          .patch(`/skus/${manual.id}`, { sets: [] })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(cleared.sets).toEqual([]);
    expect((await list('set=none')).map((sku) => sku.id)).toEqual([manual.id]);
    await admin
      .patch(`/skus/${manual.id}`, { sets: ['best'] })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const entries = await ctx.database.db
      .select({ diff: auditLog.diff })
      .from(auditLog)
      .where(eq(auditLog.entityId, manual.id));
    expect(entries.map((entry) => entry.diff)).toContainEqual({
      sets: { old: ['kvi', 'top'], new: [] },
    });
  });

  it('counts SKUs without a price in any active store and without sales', async () => {
    const seed = await seedLocations(
      adminHttp(() => ctx),
      cookie,
      ctx.fixtures.regions,
    );
    const byCode = new Map(
      (await list('page_size=100')).map((sku) => [sku.code, sku.id]),
    );
    const id = (code: string) => byCode.get(code) ?? '';
    await ctx.database.db.insert(skuStorePrices).values([
      { ourStoreId: seed.ourTashkent, skuId: id('900002'), price: 100 },
      { ourStoreId: seed.ourSamarkand, skuId: id('900003'), price: 100 },
    ]);
    await ctx.database.db
      .insert(skuSales)
      .values([{ skuId: id('900002'), salesQty: 5 }]);
    await admin
      .post(`/our-stores/${seed.ourSamarkand}/archive`)
      .expect(HttpStatus.OK);
    await admin.post(`/skus/${id('900004')}/archive`).expect(HttpStatus.OK);
    const overview = SkuSetsOverviewSchema.parse(
      (await admin.get('/skus/sets').expect(HttpStatus.OK)).body,
    );
    expect(overview).toEqual({
      items: [
        {
          set: SkuSet.Kvi,
          skus_count: 2,
          without_price_count: 1,
          without_sales_count: 1,
        },
        {
          set: SkuSet.Skvi,
          skus_count: 0,
          without_price_count: 0,
          without_sales_count: 0,
        },
        {
          set: SkuSet.Top,
          skus_count: 2,
          without_price_count: 1,
          without_sales_count: 1,
        },
        {
          set: SkuSet.FirstPrice,
          skus_count: 1,
          without_price_count: 1,
          without_sales_count: 1,
        },
      ],
      without_set_count: 1,
    });
    const manager = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.manager),
    );
    await manager.get('/skus/sets').expect(HttpStatus.FORBIDDEN);
  });
});
