import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { ImportStatus } from '../src/common/enums';
import { historyWaveRows } from '../src/database/schema';
import { HistoryImportSessionSchema } from '../src/modules/history-import/dto/history-import.dto';
import { HistoryWaveListSchema } from '../src/modules/history-import/dto/history-wave.dto';
import { HistoryConflict } from '../src/modules/history-import/history-import.constants';
import { ImportIssueCode } from '../src/modules/imports/issues/import-issue-code.enum';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  historyFile,
  type IndexesFixture,
  seedIndexesFixture,
  W45_ROWS,
} from './fixtures/indexes-fixture';
import { adminHttp, errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { uploadFile } from './utils/multipart';
import { xlsxOf } from './utils/xlsx-files';

const IMPORTS = '/history-waves/imports';

describe('Past waves from Excel (BE-11.04, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fixture: IndexesFixture;
  let superadmin: string;
  let manager: string;
  let w45File: Buffer;
  const http = adminHttp(() => ctx);
  const upload = (
    cookie: string,
    fields: Record<string, string>,
    content?: Buffer,
  ) =>
    uploadFile(
      ctx.app,
      cookie,
      IMPORTS,
      { content: content ?? w45File, name: 'KVI 02.11.2026.xlsx' },
      fields,
    );
  const form = (overrides: Record<string, string> = {}) => ({
    basket_id: fixture.basketId,
    region_id: ctx.fixtures.regions.tashkent,
    wave_date: '2026-11-02',
    ...overrides,
  });

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fixture = await seedIndexesFixture(ctx);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
    w45File = await historyFile(W45_ROWS);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('checks the file, then applies it as a closed imported wave', async () => {
    const draft = HistoryImportSessionSchema.parse(
      (await upload(superadmin, form()).expect(HttpStatus.CREATED)).body,
    );
    expect(draft).toMatchObject({
      status: ImportStatus.Draft,
      can_apply: true,
      iso_year: 2026,
      number: 45,
    });
    expect(draft.competitors.map((block) => block.name)).toEqual([
      'Makro',
      'Havas',
      'Baraka',
    ]);
    expect(draft.unknown_competitors).toEqual([
      { name: 'Korzinka Mini', letter: 'J' },
    ]);
    expect(draft.file_issues.map((issue) => issue.code)).toEqual([
      ImportIssueCode.CompetitorNotFound,
    ]);
    expect(draft.rows.items.map((row) => row.status)).toEqual([
      'ok',
      'ok',
      'warning',
    ]);
    expect(draft.rows.items[1]?.values.prices.map((p) => p.price)).toEqual([
      8_500,
      null,
      null,
    ]);

    const applied = HistoryImportSessionSchema.parse(
      (
        await http('post', `${IMPORTS}/${draft.id}/apply`, superadmin).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    expect(applied.result).toMatchObject({
      skus: 2,
      prices_found: 4,
      prices_total: 6,
    });
    const historyWaveId = applied.result?.history_wave_id ?? '';
    const stored = await ctx.database.db
      .select()
      .from(historyWaveRows)
      .where(eq(historyWaveRows.historyWaveId, historyWaveId));
    expect(stored).toHaveLength(6);

    // Повтор применения безопасен.
    await http('post', `${IMPORTS}/${draft.id}/apply`, superadmin).expect(
      HttpStatus.OK,
    );
    const list = HistoryWaveListSchema.parse(
      (await http('get', '/history-waves', manager).expect(HttpStatus.OK)).body,
    );
    expect(list.items.map((wave) => wave.id)).toEqual([historyWaveId]);
  });

  it('the same week twice, or a week with a collected wave — 409', async () => {
    const again = await upload(superadmin, form()).expect(HttpStatus.CONFLICT);
    expect(errorOf(again.body).details).toMatchObject({
      reason: HistoryConflict.HistoryWaveExists,
    });
    const collected = await upload(
      superadmin,
      form({ wave_date: '2026-11-30' }),
    ).expect(HttpStatus.CONFLICT);
    expect(errorOf(collected.body).details).toMatchObject({
      reason: HistoryConflict.CollectedWaveExists,
    });
  });

  it('validates the form and the file', async () => {
    const future = await upload(
      superadmin,
      form({ wave_date: '2099-01-05' }),
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(future.body).code).toBe(ErrorCode.VALIDATION_FAILED);
    await upload(superadmin, form({ basket_id: 'not-a-uuid' })).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    const noBlocks = await upload(
      superadmin,
      form({ wave_date: '2026-10-26' }),
      await xlsxOf([
        ['Сап код', 'Розн цена Korzinka', 'Объём продаж'],
        ['101010102-00005', 100, 1],
      ]),
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(noBlocks.body).code).toBe(ErrorCode.IMPORT_FILE_INVALID);
  });

  it('rows with cell errors block applying', async () => {
    const draft = HistoryImportSessionSchema.parse(
      (
        await upload(
          superadmin,
          form({ wave_date: '2026-10-19' }),
          await historyFile([['101010102-00005', 0, 10, 100]]),
        ).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(draft.can_apply).toBe(false);
    await http('post', `${IMPORTS}/${draft.id}/apply`, superadmin).expect(
      HttpStatus.CONFLICT,
    );
    await http('delete', `${IMPORTS}/${draft.id}`, superadmin).expect(
      HttpStatus.NO_CONTENT,
    );
  });

  it('office roles without settings.manage cannot import; foreign regions are 403', async () => {
    // Право проверяется до приёма файла: проверяем на применении (тело multipart сервер не читает).
    await http(
      'post',
      `${IMPORTS}/019a8d2e-4c10-7f00-8000-0000000000ff/apply`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);
    const foreign = await http(
      'get',
      `/history-waves?region_id=${ctx.fixtures.regions.samarkand}`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body).code).toBe(ErrorCode.FORBIDDEN);
  });

  it('deletes a past wave (superadmin), manager cannot', async () => {
    const draft = HistoryImportSessionSchema.parse(
      (
        await upload(superadmin, form({ wave_date: '2026-10-12' })).expect(
          HttpStatus.CREATED,
        )
      ).body,
    );
    const applied = HistoryImportSessionSchema.parse(
      (
        await http('post', `${IMPORTS}/${draft.id}/apply`, superadmin).expect(
          HttpStatus.OK,
        )
      ).body,
    );
    const id = applied.result?.history_wave_id ?? '';
    await http('delete', `/history-waves/${id}`, manager).expect(
      HttpStatus.FORBIDDEN,
    );
    await http('delete', `/history-waves/${id}`, superadmin).expect(
      HttpStatus.NO_CONTENT,
    );
    await http('delete', `/history-waves/${id}`, superadmin).expect(
      HttpStatus.NOT_FOUND,
    );
  });
});
