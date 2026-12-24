import { HttpStatus } from '@nestjs/common';
import { ImportRowAction, ImportStatus, StoreRole } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { XLSX_MIME_TYPE } from '../src/common/xlsx/xlsx.constants';
import type { XlsxRow } from '../src/common/xlsx/xlsx.types';
import { CompetitorImportSessionSchema } from '../src/modules/competitors-import/dto/competitors-import.dto';
import { COMPETITORS_TEMPLATE_SHEETS } from '../src/modules/competitors-import/template/competitors-template';
import { TEMPLATE_SHEETS } from '../src/modules/imports/template/import-template';
import { CompetitorPageSchema } from '../src/modules/locations/competitors/dto/competitor.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';
import { uploadFile } from './utils/multipart';
import { binaryBody, fileOf, readXlsx, xlsxOf } from './utils/xlsx-files';

const HEADER = [
  'Конкурент*',
  'Вид*',
  'Город*',
  'Маркет*',
  'Адрес',
  'Наш магазин',
];
const GOOD_ROWS: readonly XlsxRow[] = [
  ['Baraka', 'Сеть', 'ташкент', 'Чиланзар', 'ул. 1', null],
  ['baraka', 'сеть', 'Ташкент', 'Юнусабад', null, null],
  ['Чорсу', 'Базар', 'Ташкент', 'Базар Чорсу', null, 'k097'],
  ['MAKRO', 'Сеть', 'Ташкент', 'makro юнусабад', 'новый адрес', null],
];

describe('Competitors import from xlsx (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let cookie: string;
  let seed: LocationsFixture;
  const call = adminHttp(() => ctx);

  const upload = async (rows: readonly XlsxRow[]) =>
    CompetitorImportSessionSchema.parse(
      (
        await uploadFile(ctx.app, cookie, '/competitors/imports', {
          content: await xlsxOf([HEADER, ...rows]),
          name: 'konkurenty.xlsx',
        }).expect(HttpStatus.CREATED)
      ).body,
    );
  const apply = (id: string) =>
    call('post', `/competitors/imports/${id}/apply`, cookie);
  const competitors = async (q: string) =>
    CompetitorPageSchema.parse(
      (await call('get', `/competitors?q=${encodeURIComponent(q)}`, cookie))
        .body,
    ).items;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    cookie = await loginAs(ctx.app, LOGINS.superadmin);
    seed = await seedLocations(call, cookie, ctx.fixtures.regions);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('serves the template with «*» on required columns and directories to choose from', async () => {
    const response = await call('get', '/competitors/import/template', cookie)
      .buffer(true)
      .parse(binaryBody)
      .expect(HttpStatus.OK);
    expect(response.headers['content-type']).toContain(XLSX_MIME_TYPE);
    const sheets = await readXlsx(fileOf(response.body));
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      COMPETITORS_TEMPLATE_SHEETS.data,
      TEMPLATE_SHEETS.example,
      COMPETITORS_TEMPLATE_SHEETS.cities,
      COMPETITORS_TEMPLATE_SHEETS.ourStores,
      TEMPLATE_SHEETS.help,
    ]);
    expect(sheets[0]?.rows[0]).toEqual(HEADER);
    expect(sheets[2]?.rows.slice(1).map((row) => row[0])).toEqual([
      'Ташкент',
      'Самарканд',
    ]);
  });

  it('a file with errors reports every cell, writes nothing and is not applied', async () => {
    const session = await upload([
      ['Новая', 'Сеть', 'Ташкент', 'Хороший', null, null],
      ['Новая', 'Киоск', 'Атлантида', null, null, null],
      ['Makro', 'Базар', 'Ташкент', 'X', null, 'K200'],
    ]);
    expect(session).toMatchObject({
      status: ImportStatus.Draft,
      can_apply: false,
      counts: { rows_total: 3, create: 1, invalid: 2 },
    });
    const issues = session.rows.items.flatMap((row) =>
      row.issues.map((issue) => [issue.cell, issue.code]),
    );
    expect(issues).toEqual([
      ['B3', 'invalid_value'],
      ['D3', 'value_required'],
      ['C3', 'city_not_found'],
      ['B4', 'competitor_kind_mismatch'],
      ['F4', 'our_store_other_region'],
    ]);
    const blocked = await apply(session.id).expect(HttpStatus.CONFLICT);
    expect(errorOf(blocked.body).code).toBe(ErrorCode.IMPORT_HAS_ERRORS);
    expect(await competitors('Новая')).toEqual([]);
  });

  it('creates new competitors and stores, reuses existing ones, repeats safely', async () => {
    const session = await upload(GOOD_ROWS);
    expect(session.rows.items.map((row) => row.action)).toEqual([
      ImportRowAction.Create,
      ImportRowAction.Create,
      ImportRowAction.Create,
      ImportRowAction.Unchanged,
    ]);
    expect(session.plan).toMatchObject({
      new_competitors: [{ name: 'Baraka' }, { name: 'Чорсу' }],
      new_stores: 3,
      new_stores_by_city: [{ city_id: seed.tashkentCity, stores: 3 }],
      unchanged_stores: 1,
    });
    expect(await competitors('Baraka')).toEqual([]);

    const result = {
      competitors_created: 2,
      stores_created: 3,
      unchanged: 1,
    };
    const applied = await apply(session.id).expect(HttpStatus.OK);
    expect(applied.body).toMatchObject({
      status: ImportStatus.Applied,
      result,
    });
    const repeated = await apply(session.id).expect(HttpStatus.OK);
    expect(repeated.body).toMatchObject({ result });

    const [baraka] = await competitors('Baraka');
    expect(baraka?.stores.map((store) => [store.name, store.role])).toEqual([
      ['Чиланзар', StoreRole.Primary],
      ['Юнусабад', StoreRole.Reserve],
    ]);
    const [chorsu] = await competitors('Чорсу');
    expect(chorsu?.stores[0]?.our_store?.code).toBe('K097');
    const [makro] = await competitors('Makro');
    expect(makro?.stores).toMatchObject([
      { name: 'Makro Юнусабад', address: null },
    ]);
  });

  it('the same file again changes nothing', async () => {
    const session = await upload(GOOD_ROWS);
    expect(session.counts).toMatchObject({ create: 0, unchanged: 4 });
    const applied = await apply(session.id).expect(HttpStatus.OK);
    expect(applied.body).toMatchObject({
      result: { competitors_created: 0, stores_created: 0, unchanged: 4 },
    });
  });

  it('directories changed after the check — 409 IMPORT_OUTDATED, nothing is written', async () => {
    const session = await upload([
      ['Поздняя', 'Сеть', 'Самарканд', 'A', null, null],
      ['Makro', 'Сеть', 'Самарканд', 'B', null, null],
    ]);
    await call('patch', `/chains/${seed.makro}`, cookie, {
      kind: 'bazaar',
    }).expect(HttpStatus.OK);
    const outdated = await apply(session.id).expect(HttpStatus.CONFLICT);
    expect(errorOf(outdated.body).code).toBe(ErrorCode.IMPORT_OUTDATED);
    expect(await competitors('Поздняя')).toEqual([]);
  });
});
