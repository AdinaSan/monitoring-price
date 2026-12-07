import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ExcelXlsxReader } from '../../../common/xlsx/excel-xlsx.reader';
import {
  type XlsxSheet,
  XlsxFileFailure,
} from '../../../common/xlsx/xlsx.types';
import type { ImportColumn } from './import-column';
import { columnLetter, normalizeHeader } from './import-column';
import { readImportTable } from './import-table';
import { xlsxFailureOf } from '../../../common/testing/xlsx-failure';

const COLUMNS: readonly ImportColumn<'code' | 'price' | 'volume'>[] = [
  { key: 'code', header: 'Код SAP', aliases: ['Сап код'], required: true },
  { key: 'price', header: 'Цена', required: false },
  {
    key: 'volume',
    header: 'Объём продаж',
    prefixes: ['Объём продаж'],
    required: true,
  },
];

const sheet = (rows: XlsxSheet['rows'], name = 'Лист1'): XlsxSheet => ({
  name,
  rows,
});

describe('template columns and the data table', () => {
  it('normalizes headers and numbers columns like Excel', () => {
    expect(normalizeHeader('  Объём  ПРОДАЖ* ')).toBe('объем продаж');
    expect([0, 25, 26, 51, 701].map(columnLetter)).toEqual([
      'A',
      'Z',
      'AA',
      'AZ',
      'ZZ',
    ]);
  });

  it('finds the header below a title, maps columns, skips blank rows and lists the rest', () => {
    const table = readImportTable(
      [
        sheet([['Отчёт'], ['x']], 'Обложка'),
        sheet([
          ['KVI'],
          ['КМ', 'сап код', 'Объём продаж 12.09 - 22.09', 'Конкурента X'],
          [null, null, null, 'Розн цена'],
          [1, '101', 70452, null],
          [null, '#N/A', null, 5],
          [1, '102', 0, null],
        ]),
      ],
      COLUMNS,
    );
    expect(table).toMatchObject({
      sheetName: 'Лист1',
      headerRow: 2,
      missing: ['price'],
    });
    expect(table.columns.get('volume')).toMatchObject({
      letter: 'C',
      header: 'Объём продаж 12.09 - 22.09',
    });
    expect(table.ignored).toEqual([
      { index: 0, letter: 'A', header: 'КМ' },
      { index: 3, letter: 'D', header: 'Конкурента X' },
    ]);
    expect(table.rows.map((row) => row.rowNumber)).toEqual([4, 6]);
  });

  it('rejects files without required or with duplicated columns, or without data', () => {
    const missing = xlsxFailureOf(() =>
      readImportTable(
        [
          sheet([
            ['Сап код', 'Цена'],
            ['1', 2],
          ]),
        ],
        COLUMNS,
      ),
    );
    expect(missing).toMatchObject({
      reason: XlsxFileFailure.MissingColumns,
      params: {
        missing: ['volume'],
        expected_headers: ['Код SAP', 'Объём продаж'],
      },
    });
    const duplicated = xlsxFailureOf(() =>
      readImportTable(
        [
          sheet([
            ['Код SAP', 'Сап код', 'Объём продаж'],
            ['1', '2', 3],
          ]),
        ],
        COLUMNS,
      ),
    );
    expect(duplicated.reason).toBe(XlsxFileFailure.DuplicateColumns);
    const empty = xlsxFailureOf(() =>
      readImportTable(
        [
          sheet([
            ['Код SAP', 'Объём продаж'],
            [null, null],
          ]),
        ],
        COLUMNS,
      ),
    );
    expect(empty.reason).toBe(XlsxFileFailure.NoDataRows);
  });

  it('reads the upload template agreed with the customer (docs/upd.xlsx)', async () => {
    const content = readFileSync(
      join(__dirname, '../../../../../docs/upd.xlsx'),
    );
    const sheets = await new ExcelXlsxReader().read(content);
    const table = readImportTable(sheets, COLUMNS);
    expect(table).toMatchObject({ sheetName: 'Лист1', headerRow: 1 });
    expect(table.columns.get('code')?.letter).toBe('B');
    expect(table.columns.get('volume')?.letter).toBe('J');
    expect(table.rows).toHaveLength(101);
    expect(table.rows[0]?.rowNumber).toBe(4);
  });
});
