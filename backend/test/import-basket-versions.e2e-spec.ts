import { HttpStatus } from '@nestjs/common';
import { BasketVersionStatus, ImportStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { ImportIssueSeverity } from '../src/modules/imports/issues/import-issue-code.enum';
import { errorOf } from './utils/admin-http';
import {
  basketSession,
  importPath,
  type KviImportContext,
  setupKviImport,
  uploadKvi,
} from './utils/basket-import-setup';
import { firstPriceOnlyRow, kviFileRows } from './utils/basket-xlsx';
import { uploadFile } from './utils/multipart';

const SEED_TIMEOUT_MS = 180_000;

/**
 * Приёмка спринта: «суперадмин загружает корзину KVI из xlsx — файл с ошибками не применяется,
 * ошибки видны по строкам». Файл строится из фикстуры KVI от 04.11.2026 по шаблону upd.xlsx.
 */
describe('KVI basket version import: check and per-row errors (BE-2.05, e2e, dev seed)', () => {
  let kvi: KviImportContext;

  beforeAll(async () => {
    kvi = await setupKviImport();
  }, SEED_TIMEOUT_MS);

  afterAll(async () => {
    await kvi.ctx.close();
  });

  it('checks the KVI file from the fixture: counts match, nothing changed vs the seeded active version', async () => {
    const rows = kviFileRows();
    const response = await uploadKvi(kvi, rows, {});
    expect(response.status).toBe(HttpStatus.CREATED);
    const checked = basketSession(response.body);
    expect(checked).toMatchObject({
      status: ImportStatus.Draft,
      can_apply: true,
      header_row: 1,
      counts: {
        rows_total: rows.length,
        rows_with_errors: 0,
        unchanged: rows.length,
      },
      base_version: { version: 2, status: BasketVersionStatus.Active },
      sales_period: {
        from: '2026-09-12',
        to: '2026-09-22',
        source: 'file_header',
      },
      comparison: {
        summary: {
          items_before: rows.length,
          items_after: rows.length,
          added: 0,
          removed: 0,
          changed: 0,
        },
      },
    });
    expect(checked.file_issues.map((issue) => issue.code)).toEqual([
      'sales_period_from_header',
    ]);
    expect(checked.columns.ignored.map((column) => column.letter)).toEqual([
      'A',
      'D',
      'E',
      'F',
      'L',
      'M',
    ]);
    expect(checked.comparison.summary.sales_volume_delta).toBe(0);
  });

  it('a file with errors is not applied; errors are visible per row and cell', async () => {
    const [first, second] = kviFileRows();
    if (first === undefined || second === undefined) {
      throw new Error('fixture is empty');
    }
    const broken = [
      first,
      second,
      first,
      { ...firstPriceOnlyRow(), code: '199999999-00001' },
      { ...firstPriceOnlyRow(), price: 'abc', volume: -1 },
    ];
    const checked = basketSession((await uploadKvi(kvi, broken)).body);
    expect(checked).toMatchObject({
      can_apply: false,
      counts: { rows_with_errors: 3 },
    });
    const errors = basketSession(
      (await kvi.admin.get(importPath(kvi, checked.id, '?filter=errors'))).body,
    ).rows.items.map((row) => [
      row.row_number,
      row.issues
        .filter((issue) => issue.severity === ImportIssueSeverity.Error)
        .map((issue) => [issue.code, issue.cell]),
    ]);
    expect(errors).toEqual([
      [5, [['duplicate_in_file', 'B5']]],
      [6, [['sku_not_found', 'B6']]],
      [
        7,
        [
          ['invalid_number', 'G7'],
          ['must_be_non_negative', 'J7'],
        ],
      ],
    ]);
    const blocked = await kvi.admin.post(importPath(kvi, checked.id, '/apply'));
    expect(errorOf(blocked.body)).toMatchObject({
      code: ErrorCode.IMPORT_HAS_ERRORS,
      details: { rows_with_errors: 3 },
    });
  });

  it('rejects .xlsb with a clear reason', async () => {
    const response = await uploadFile(
      kvi.ctx.app,
      kvi.cookie,
      `/baskets/${kvi.basketId}/versions/imports`,
      {
        content: Buffer.from('x'),
        name: 'Таблица_PI_по_корзинке_ЯН KVI 04.11.2026.xlsb',
      },
    );
    expect(errorOf(response.body)).toMatchObject({
      code: ErrorCode.IMPORT_FILE_INVALID,
      details: { reason: 'unsupported_format', format: 'xlsb' },
    });
  });
});
