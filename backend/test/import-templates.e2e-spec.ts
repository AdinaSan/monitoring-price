import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { XLSX_MIME_TYPE } from '../src/common/xlsx/xlsx.constants';
import type { XlsxRow, XlsxSheet } from '../src/common/xlsx/xlsx.types';
import { BasketImportSessionSchema } from '../src/modules/basket-versions/dto/basket-import.dto';
import {
  BASKET_TEMPLATE_FILE_NAME,
  BASKET_TEMPLATE_SHEETS,
} from '../src/modules/basket-versions/import/basket-import-template';
import { HistoryImportSessionSchema } from '../src/modules/history-import/dto/history-import.dto';
import {
  HISTORY_TEMPLATE_FILE_NAME,
  HISTORY_TEMPLATE_SHEETS,
} from '../src/modules/history-import/template/history-template';
import { TEMPLATE_SHEETS } from '../src/modules/imports/template/import-template';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type IndexesFixture,
  seedIndexesFixture,
  SKU,
} from './fixtures/indexes-fixture';
import { ADMIN_API } from './utils/admin-client';
import { adminHttp, errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { uploadFile } from './utils/multipart';
import { binaryBody, fileOf, readXlsx, xlsxBook } from './utils/xlsx-files';

const BASKET_TEMPLATE = '/baskets/versions/import/template';
const HISTORY_TEMPLATE = '/history-waves/import/template';
/** Свободная неделя для прошлой волны (занятые — в history-import.e2e-spec). */
const FREE_WAVE_DATE = '2026-10-05';

/** Лист данных шаблона с дописанными строками — как файл, заполненный пользователем. */
function filled(
  sheets: readonly XlsxSheet[],
  dataSheet: string,
  rows: readonly XlsxRow[],
) {
  return xlsxBook(
    sheets.map((sheet) => ({
      name: sheet.name,
      rows: sheet.name === dataSheet ? [...sheet.rows, ...rows] : sheet.rows,
    })),
  );
}

describe('Import templates for basket versions and past waves (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fixture: IndexesFixture;
  let superadmin: string;
  let manager: string;
  const http = adminHttp(() => ctx);

  const download = async (path: string, fileName: string) => {
    const response = await http('get', path, superadmin)
      .buffer(true)
      .parse(binaryBody)
      .expect(HttpStatus.OK);
    expect(response.headers['content-type']).toContain(XLSX_MIME_TYPE);
    expect(response.headers['content-disposition']).toContain(fileName);
    return readXlsx(fileOf(response.body));
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fixture = await seedIndexesFixture(ctx);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('basket template: sheets, headers; filled data sheet passes the check without errors', async () => {
    const sheets = await download(BASKET_TEMPLATE, BASKET_TEMPLATE_FILE_NAME);
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      BASKET_TEMPLATE_SHEETS.data,
      TEMPLATE_SHEETS.example,
      BASKET_TEMPLATE_SHEETS.stores,
      TEMPLATE_SHEETS.help,
    ]);
    const content = await filled(sheets, BASKET_TEMPLATE_SHEETS.data, [
      [SKU.milk, 'Молоко', 12_000, null, null, 10, 9_500],
      [SKU.kefir, 'Кефир', 8_000, 8_500, null, 20, 6_100],
    ]);
    const response = await uploadFile(
      ctx.app,
      superadmin,
      `/baskets/${fixture.basketId}/versions/imports`,
      { content, name: 'basket-version-template.xlsx' },
      { sales_period_from: '2026-11-24', sales_period_to: '2026-12-03' },
    ).expect(HttpStatus.CREATED);
    const session = BasketImportSessionSchema.parse(response.body);
    expect(session.columns.missing).toEqual([]);
    expect(session.columns.ignored).toEqual([]);
    expect(session.counts).toMatchObject({
      rows_total: 2,
      rows_with_errors: 0,
    });
    expect(session.can_apply).toBe(true);
  });

  it('past wave template: a block per active chain; filled data sheet passes the check', async () => {
    const sheets = await download(HISTORY_TEMPLATE, HISTORY_TEMPLATE_FILE_NAME);
    const data = sheets.find(
      (sheet) => sheet.name === HISTORY_TEMPLATE_SHEETS.data,
    );
    const chainNames = (data?.rows[0] ?? []).slice(4).map(String);
    expect(chainNames).toEqual(expect.arrayContaining(['Havas', 'Baraka']));
    const content = await filled(sheets, HISTORY_TEMPLATE_SHEETS.data, [
      [SKU.milk, 'Молоко', 12_000, 10, ...chainNames.map(() => 12_500)],
      [
        SKU.kefir,
        'Кефир',
        8_000,
        20,
        ...chainNames.map(() => 'Товар отсутствует'),
      ],
    ]);
    const response = await uploadFile(
      ctx.app,
      superadmin,
      '/history-waves/imports',
      { content, name: 'history-wave-template.xlsx' },
      {
        basket_id: fixture.basketId,
        region_id: ctx.fixtures.regions.tashkent,
        wave_date: FREE_WAVE_DATE,
      },
    ).expect(HttpStatus.CREATED);
    const session = HistoryImportSessionSchema.parse(response.body);
    expect(session.competitors.map((block) => block.name)).toEqual(chainNames);
    expect(session.unknown_competitors).toEqual([]);
    expect(session.counts).toMatchObject({
      rows_total: 2,
      rows_with_errors: 0,
    });
    expect(session.can_apply).toBe(true);
  });

  it('templates need a session (401) and settings.manage (403)', async () => {
    for (const path of [BASKET_TEMPLATE, HISTORY_TEMPLATE]) {
      const anonymous = await request(ctx.app.getHttpServer())
        .get(`${ADMIN_API}${path}`)
        .expect(HttpStatus.UNAUTHORIZED);
      expect(errorOf(anonymous.body).code).toBe(ErrorCode.UNAUTHORIZED);
      const forbidden = await http('get', path, manager).expect(
        HttpStatus.FORBIDDEN,
      );
      expect(errorOf(forbidden.body).code).toBe(ErrorCode.FORBIDDEN);
    }
  });
});
