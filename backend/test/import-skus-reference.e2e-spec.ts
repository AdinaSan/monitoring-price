import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { ImportRowAction } from '../src/common/enums';
import { skus } from '../src/database/schema';
import { CategoryPageSchema } from '../src/modules/categories/dto/category.dto';
import { SkuImportSessionSchema } from '../src/modules/sku-import/dto/sku-import.dto';
import type { XlsxRow } from '../src/common/xlsx/xlsx.types';
import { SkuPageSchema } from '../src/modules/skus/dto/sku.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { type AdminClient, adminClient } from './utils/admin-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { uploadFile } from './utils/multipart';
import { xlsxOf } from './utils/xlsx-files';

/** Заголовки как в эталоне Korzinka: с пробелами в конце, без колонок фасовки (Q-46, Q-47). */
const REFERENCE_HEADER = [
  'КМ',
  'Сап код ',
  'Наименование SKU ',
  'Бренд ',
  'Категория товара (группа товаров) ',
  'Спецификация',
];
const EXACT = 'Товар к товару';

describe('SKU import in the reference file format (BE-2.19, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let cookie: string;
  let admin: AdminClient;

  const session = (body: unknown) => SkuImportSessionSchema.parse(body);
  const importRows = async (rows: XlsxRow[]) => {
    const created = session(
      (
        await uploadFile(ctx.app, cookie, '/skus/imports', {
          content: await xlsxOf([REFERENCE_HEADER, ...rows]),
          name: 'reference.xlsx',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
    const applied = session(
      (
        await admin
          .post(`/skus/imports/${created.id}/apply`)
          .expect(HttpStatus.OK)
      ).body,
    );
    return { created, applied };
  };
  const issuesOf = (created: ReturnType<typeof session>) =>
    created.rows.items.map((row) =>
      row.issues.map((issue) => [issue.code, issue.params]),
    );
  const skuByCode = async (code: string) =>
    SkuPageSchema.parse((await admin.get(`/skus?q=${code}`)).body).items[0];
  const categoriesNamed = async (q: string) =>
    CategoryPageSchema.parse((await admin.get(`/categories?q=${q}`)).body)
      .items;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    cookie = await loginAs(ctx.app, LOGINS.superadmin);
    admin = adminClient(ctx.app, cookie);
    await admin
      .post('/categories', { sap_code: '101010102', name_ru: 'Вода' })
      .expect(HttpStatus.CREATED);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('takes the category by name and creates missing ones once', async () => {
    const { created, applied } = await importRows([
      [1, '201010102-00005', 'Вода Eco 1,5л', 'Hydrolife', '  вода ', EXACT],
      [1, '201010202-00017', 'Сок 1л', 'Bliss', 'Соки и  нектары', EXACT],
      [2, '201010202-00018', 'Сок 0,2л', 'Bliss', 'соки и нектары', EXACT],
    ]);
    expect(created.can_apply).toBe(true);
    expect(issuesOf(created)).toEqual([
      [],
      [['category_created', { name: 'Соки и нектары' }]],
      [['category_created', { name: 'соки и нектары' }]],
    ]);
    expect(applied.result).toEqual({
      created: 3,
      updated: 0,
      unchanged: 0,
      categories_created: 1,
    });
    expect(await categoriesNamed('нектары')).toEqual([
      expect.objectContaining({ name_ru: 'Соки и нектары', sku_count: 2 }),
    ]);
    expect(await categoriesNamed('Вода')).toEqual([
      expect.objectContaining({ name_ru: 'Вода', sku_count: 1 }),
    ]);
  });

  it('reads the pack from the name, warns when it cannot, and keeps «Товар к товару» out of the hint', async () => {
    const { created } = await importRows([
      [3, '301010101-00001', 'Колбаса П/К Фаровон 500±20г', 'Asl', null, EXACT],
      [3, '301010101-00002', 'Сыр Pure Milky гауда 45% вес', 'PM', null, EXACT],
      [3, '301010101-00003', 'Nescafe 3 в 1 крепкий', 'Nestle', null, EXACT],
      [3, '301010101-00004', 'Чай 100г', 'Ahmad', null, 'Только в пачке'],
    ]);
    expect(created.rows.items.map((row) => row.values.pack_qty)).toEqual([
      500,
      1,
      null,
      100,
    ]);
    expect(issuesOf(created)).toEqual([
      [],
      [],
      [['pack_not_recognized', {}]],
      [],
    ]);
    expect(await skuByCode('301010101-00001')).toMatchObject({
      pack_qty: 500,
      pack_unit: 'g',
      spec: null,
    });
    expect(await skuByCode('301010101-00002')).toMatchObject({
      pack_qty: 1,
      pack_unit: 'kg',
    });
    expect((await skuByCode('301010101-00004'))?.spec).toBe('Только в пачке');
  });

  it('«КМ» is the category number: a new category gets it, a nameless row is found by it', async () => {
    await importRows([
      [27, '401010101-00001', 'Масло 200г', 'Asl', 'Сыры и масло', EXACT],
    ]);
    expect(await categoriesNamed('Сыры')).toEqual([
      expect.objectContaining({ name_ru: 'Сыры и масло', sap_code: '27' }),
    ]);
    await importRows([[27, '401010101-00002', 'Сыр 300г', 'Asl', null, EXACT]]);
    const [first, second] = [
      await skuByCode('401010101-00001'),
      await skuByCode('401010101-00002'),
    ];
    expect(second?.category?.id).toBe(first?.category?.id);
    // Номер занят другой категорией — новая остаётся без номера, чужой не забирает.
    await importRows([
      [27, '401010101-00003', 'Йогурт 100г', 'Asl', 'Йогурты', EXACT],
    ]);
    expect(await categoriesNamed('Йогурты')).toEqual([
      expect.objectContaining({ sap_code: null }),
    ]);
  });

  it('clears «Товар к товару» saved as a hint by an earlier import', async () => {
    await ctx.database.db
      .update(skus)
      .set({ spec: EXACT })
      .where(eq(skus.code, '201010102-00005'));
    const { created } = await importRows([
      [1, '201010102-00005', 'Вода Eco 1,5л', 'Hydrolife', 'Вода', EXACT],
    ]);
    expect(created.rows.items[0]?.action).toBe(ImportRowAction.Update);
    expect((await skuByCode('201010102-00005'))?.spec).toBeNull();
  });
});
