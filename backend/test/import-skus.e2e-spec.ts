import { HttpStatus } from '@nestjs/common';
import { zipSync } from 'fflate';
import { ImportRowAction, ImportStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_HOUR } from '../src/common/time/clock';
import { XLSX_LIMITS, XLSX_MIME_TYPE } from '../src/common/xlsx/xlsx.constants';
import { SkuImportSessionSchema } from '../src/modules/sku-import/dto/sku-import.dto';
import { SKU_TEMPLATE_SHEETS } from '../src/modules/sku-import/sku-import-template.service';
import { CategoryPageSchema } from '../src/modules/categories/dto/category.dto';
import { SkuPageSchema } from '../src/modules/skus/dto/sku.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { type AdminClient, adminClient } from './utils/admin-client';
import { errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { uploadFile } from './utils/multipart';
import { binaryBody, fileOf, readXlsx, xlsxOf } from './utils/xlsx-files';

const HEADER = [
  'Код SAP',
  'Наименование',
  'Код категории SAP',
  'Фасовка, количество',
  'Фасовка, единица',
  'Штрихкод EAN',
];
const VALID_EAN = '4006381333931';
const EXPIRY_MS = 25 * MS_PER_HOUR;

describe('SKU catalog import from xlsx (BE-2.04, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let cookie: string;
  let admin: AdminClient;

  const upload = (content: Buffer, name = 'catalog.xlsx') =>
    uploadFile(ctx.app, cookie, '/skus/imports', { content, name });
  const session = (body: unknown) => SkuImportSessionSchema.parse(body);
  const skuTotal = async (q: string) =>
    SkuPageSchema.parse((await admin.get(`/skus?q=${q}`)).body).meta.total;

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

  it('serves the template: data sheet, example, category list, help', async () => {
    const response = await admin
      .get('/skus/import/template')
      .buffer(true)
      .parse(binaryBody)
      .expect(HttpStatus.OK);
    expect(response.headers['content-type']).toContain(XLSX_MIME_TYPE);
    const body = fileOf(response.body);
    const sheets = await readXlsx(body);
    expect(sheets.map((sheet) => sheet.name)).toEqual(
      Object.values(SKU_TEMPLATE_SHEETS),
    );
    expect(sheets[0]?.rows[0]?.slice(0, 2)).toEqual([
      'Код SAP',
      'Наименование',
    ]);
    expect(sheets[2]?.rows[1]).toEqual(['101010102', 'Вода', null]);
  });

  it('a file with errors is not applied; errors are reported per row and column', async () => {
    const created = session(
      (
        await upload(
          await xlsxOf([
            HEADER,
            ['104233', 'Кефир 2,5% 0,9 л', '101010102', '0,9', 'л', VALID_EAN],
            ['104233', 'Кефир дубль', null, null, null, null],
            ['104234', null, '999999999', 'abc', null, '123'],
            ['M-000009', 'Ручной', null, null, null, null],
            [null, null, null, null, null, null],
          ]),
        ).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(created).toMatchObject({
      status: ImportStatus.Draft,
      can_apply: false,
      counts: { rows_total: 4, create: 1, invalid: 3 },
    });
    const errors = session(
      (await admin.get(`/skus/imports/${created.id}?filter=errors`)).body,
    ).rows.items;
    expect(errors.map((row) => row.row_number)).toEqual([3, 4, 5]);
    expect(errors[0]?.issues[0]).toMatchObject({
      code: 'duplicate_in_file',
      column: 'code',
      cell: 'A3',
      params: { code: '104233', first_row: 2 },
    });
    expect(errors[1]?.issues.map((issue) => [issue.code, issue.cell])).toEqual([
      ['value_required', 'B4'],
      ['invalid_number', 'D4'],
      ['invalid_ean', 'F4'],
    ]);
    expect(errors[2]?.issues[0]?.code).toBe('invalid_code');

    const blocked = await admin.post(`/skus/imports/${created.id}/apply`);
    expect(blocked.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(blocked.body)).toMatchObject({
      code: ErrorCode.IMPORT_HAS_ERRORS,
      details: { rows_with_errors: 3 },
    });
    expect(await skuTotal('104233')).toBe(0);
  });

  it('a fixed file is applied once; repeating apply is safe; applied cannot be discarded', async () => {
    const created = session(
      (
        await upload(
          await xlsxOf([
            HEADER,
            ['104233', 'Кефир 2,5% 0,9 л', '101010102', 0.9, 'l', VALID_EAN],
            [104235, 'Гречка 900 г', null, 900, 'г', null],
          ]),
        ).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(created.can_apply).toBe(true);
    expect(created.rows.items.map((row) => row.action)).toEqual([
      ImportRowAction.Create,
      ImportRowAction.Create,
    ]);
    const applied = session(
      (
        await admin
          .post(`/skus/imports/${created.id}/apply`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(applied).toMatchObject({
      status: ImportStatus.Applied,
      result: { created: 2, updated: 0, unchanged: 0 },
    });
    expect(await skuTotal('104233')).toBe(1);
    expect(await skuTotal('104235')).toBe(1);

    const again = session(
      (
        await admin
          .post(`/skus/imports/${created.id}/apply`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(again.result).toEqual(applied.result);
    const discard = await admin.delete(`/skus/imports/${created.id}`);
    expect(errorOf(discard.body).code).toBe(ErrorCode.IMPORT_ALREADY_APPLIED);

    const repeat = session(
      (
        await upload(
          await xlsxOf([
            HEADER,
            ['104235', 'Гречка 900 г', null, 900, 'g', null],
          ]),
        )
      ).body,
    );
    expect(repeat.rows.items[0]?.action).toBe(ImportRowAction.Unchanged);
  });

  it('takes the category by name as in the reference file and creates missing ones once (BE-2.19)', async () => {
    const created = session(
      (
        await upload(
          await xlsxOf([
            [
              'КМ',
              'Сап код ',
              'Наименование SKU ',
              'Бренд ',
              'Категория товара (группа товаров) ',
            ],
            [1, '201010102-00005', 'Вода Eco 1,5л', 'Hydrolife', '  вода '],
            [1, '201010202-00017', 'Сок 1л', 'Bliss', 'Соки и  нектары'],
            [2, '201010202-00018', 'Сок 0,2л', 'Bliss', 'соки и нектары'],
          ]),
        ).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(created.can_apply).toBe(true);
    const warnings = created.rows.items.map((row) =>
      row.issues.map((issue) => [issue.code, issue.params]),
    );
    expect(warnings).toEqual([
      [],
      [['category_created', { name: 'Соки и нектары' }]],
      [['category_created', { name: 'соки и нектары' }]],
    ]);
    const applied = session(
      (
        await admin
          .post(`/skus/imports/${created.id}/apply`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(applied.result).toEqual({
      created: 3,
      updated: 0,
      unchanged: 0,
      categories_created: 1,
    });
    const categoriesNamed = async (q: string) =>
      CategoryPageSchema.parse((await admin.get(`/categories?q=${q}`)).body)
        .items;
    expect(await categoriesNamed('нектары')).toEqual([
      expect.objectContaining({ name_ru: 'Соки и нектары', sku_count: 2 }),
    ]);
    // 104233 из предыдущего теста и строка этого файла
    expect(await categoriesNamed('Вода')).toEqual([
      expect.objectContaining({ name_ru: 'Вода', sku_count: 2 }),
    ]);
  });

  it('rejects .xlsb (by name and by content), a non-Excel file and missing columns', async () => {
    const xlsbByName = await upload(
      await xlsxOf([HEADER]),
      'KVI 04.11.2026.xlsb',
    );
    expect(errorOf(xlsbByName.body)).toMatchObject({
      code: ErrorCode.IMPORT_FILE_INVALID,
      details: { reason: 'unsupported_format', format: 'xlsb' },
    });
    const binary = Buffer.from(
      zipSync({ 'xl/workbook.bin': new Uint8Array([1, 2, 3]) }),
    );
    const xlsbByContent = await upload(binary, 'renamed.xlsx');
    expect(errorOf(xlsbByContent.body).details).toMatchObject({
      format: 'xlsb',
    });
    const text = await upload(Buffer.from('code;name\n1;x'), 'catalog.xlsx');
    expect(errorOf(text.body).details).toMatchObject({
      reason: 'file_corrupted',
    });
    const missing = await upload(
      await xlsxOf([
        ['Бренд', 'КМ'],
        ['X', 1],
      ]),
    );
    expect(missing.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(missing.body).details).toMatchObject({
      reason: 'missing_columns',
      missing: ['code', 'name'],
    });
  });

  it('rejects an oversize file with 413 before reading it', async () => {
    const response = await upload(
      Buffer.alloc(XLSX_LIMITS.MAX_FILE_BYTES + 1),
      'big.xlsx',
    );
    expect(response.status).toBe(HttpStatus.PAYLOAD_TOO_LARGE);
    expect(errorOf(response.body)).toMatchObject({
      code: ErrorCode.PAYLOAD_TOO_LARGE,
      details: {
        reason: 'file_too_large',
        max_bytes: XLSX_LIMITS.MAX_FILE_BYTES,
      },
    });
  });

  it('expires an unapplied session after 24 h; a discarded one answers 410', async () => {
    const file = await xlsxOf([
      HEADER,
      ['104299', 'Соль 1 кг', null, null, null, null],
    ]);
    const stale = session((await upload(file)).body);
    const discarded = session((await upload(file)).body);
    await admin
      .delete(`/skus/imports/${discarded.id}`)
      .expect(HttpStatus.NO_CONTENT);
    const gone = await admin.get(`/skus/imports/${discarded.id}`);
    expect(errorOf(gone.body).code).toBe(ErrorCode.IMPORT_DISCARDED);

    ctx.clock.advance(EXPIRY_MS);
    cookie = await loginAs(ctx.app, LOGINS.superadmin);
    admin = adminClient(ctx.app, cookie);
    const expired = await admin.post(`/skus/imports/${stale.id}/apply`);
    expect(expired.status).toBe(HttpStatus.GONE);
    expect(errorOf(expired.body).code).toBe(ErrorCode.IMPORT_EXPIRED);
    expect(await skuTotal('104299')).toBe(0);
  });
});
