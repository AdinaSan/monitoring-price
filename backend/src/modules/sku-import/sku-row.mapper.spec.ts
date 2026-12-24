import { PackUnit, SkuSource } from '../../common/enums';
import { readImportTable } from '../imports/columns/import-table';
import { SkuRowErrorCode } from '../skus/sku-bulk.types';
import { bulkIssues } from './sku-bulk-issues';
import { SKU_IMPORT_COLUMNS } from './sku-import.columns';
import { mapSkuRow, toSkuRowInput } from './sku-row.mapper';

const table = readImportTable(
  [
    {
      name: 'SKU',
      rows: [
        [
          'code',
          'Наименование',
          'Фасовка, количество',
          'Фасовка, единица',
          'Штрихкод EAN',
          'КМ',
        ],
        [104233, 'Кефир', '0,9', 'Л.', 4006381333931, 2],
        ['104234', null, 'abc', 'коробка', null, 1.5],
      ],
    },
  ],
  SKU_IMPORT_COLUMNS,
);
const [good, bad] = table.rows.map((row) => mapSkuRow(row, table));

describe('SKU file rows', () => {
  it('parses numeric codes, decimal commas, Russian units and barcodes', () => {
    expect(good?.issues).toEqual([]);
    expect(toSkuRowInput(good?.values ?? fail())).toEqual({
      code: '104233',
      source: SkuSource.Xlsx,
      name: 'Кефир',
      category_sap_code: null,
      category_name: null,
      brand: null,
      pack_qty: 0.9,
      pack_unit: PackUnit.Liter,
      spec: null,
      ean: '4006381333931',
      km_number: 2,
      sets: null,
    });
  });

  it('reports cell errors with the Excel address', () => {
    expect(bad?.issues.map((issue) => [issue.code, issue.cell])).toEqual([
      ['value_required', 'B3'],
      ['invalid_number', 'C3'],
      ['invalid_value', 'D3'],
      ['invalid_integer', 'F3'],
    ]);
  });

  it('turns catalog check errors into issue codes, skipping columns already flagged', () => {
    const issues = bulkIssues(
      [
        { path: 'name', code: 'too_small', message: '' },
        { path: 'code', code: SkuRowErrorCode.DuplicateInFile, message: '' },
        { path: 'ean', code: 'custom', message: '' },
        { path: 'pack_unit', code: 'custom', message: '' },
      ],
      bad ?? fail(),
      table,
      new Map([['104234', 2]]),
    );
    expect(
      issues.map((issue) => [issue.code, issue.column, issue.params]),
    ).toEqual([
      ['duplicate_in_file', 'code', { code: '104234', first_row: 2 }],
      ['invalid_ean', 'ean', {}],
    ]);
  });
});

function fail(): never {
  throw new Error('row is missing');
}
