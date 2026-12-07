import { ImportRowAction } from '../../../common/enums';
import type { XlsxRow } from '../../../common/xlsx/xlsx.types';
import { readImportTable } from '../../imports/columns/import-table';
import type { ComparableItem } from '../comparison/version-comparison';
import { BASKET_IMPORT_COLUMNS } from './basket-import.columns';
import { checkBasketRows } from './basket-row.checks';
import { mapBasketRow } from './basket-row.mapper';

const HEADER = [
  'Сап код',
  'Розн цена Korzinka',
  'Цена без РМ',
  'Срок РМ',
  'Объём продаж 12.09 - 22.09',
  'Закупочная цена',
];
const SKUS = new Map([
  ['A1', { id: 'sku-a', code: 'A1', name: 'Вода', archived: false }],
  ['B2', { id: 'sku-b', code: 'B2', name: 'Сыр', archived: false }],
  ['C3', { id: 'sku-c', code: 'C3', name: 'Чай', archived: true }],
]);
const PREVIOUS: ComparableItem = {
  sku_id: 'sku-a',
  sku_code: 'A1',
  sku_name: 'Вода',
  our_price: 4_790,
  our_regular_price: null,
  our_promo_until: null,
  sales_volume: 70_452,
  purchase_price: 4_172,
};

function check(rows: readonly XlsxRow[]) {
  const table = readImportTable(
    [{ name: 'KVI', rows: [HEADER, ...rows] }],
    BASKET_IMPORT_COLUMNS,
  );
  return checkBasketRows(
    table.rows.map((row) => mapBasketRow(row, table)),
    {
      table,
      skuByCode: SKUS,
      previousBySku: new Map([['sku-a', PREVIOUS]]),
      thresholdPercent: 30,
      validFrom: '2026-12-07',
    },
  );
}

const codes = (issues: readonly { code: string }[]) =>
  issues.map((issue) => issue.code);

describe('basket file rows: cells, catalog and active version checks', () => {
  it('maps the template cells and compares with the active version', () => {
    const { rows, items } = check([
      ['A1', '4 790', '#N/A', new Date(Date.UTC(9999, 11, 31)), 70_452, 4172],
      ['B2', 39_990, 41_990, '20.12.2026', 4_499.482, 0],
    ]);
    expect(rows.map((row) => row.action)).toEqual([
      ImportRowAction.Unchanged,
      ImportRowAction.Create,
    ]);
    expect(codes(rows[0]?.issues ?? [])).toEqual([]);
    expect(codes(rows[1]?.issues ?? [])).toEqual(['purchase_price_missing']);
    expect(rows[1]?.values).toMatchObject({
      sku_id: 'sku-b',
      catalog_name: 'Сыр',
      our_regular_price: 41_990,
      our_promo_until: '2026-12-20',
      sales_volume: 4_499.482,
      purchase_price: null,
      previous: null,
    });
    expect(items.map((item) => item.sku_id)).toEqual(['sku-a', 'sku-b']);
  });

  it('flags catalog errors and the warnings of the spec', () => {
    const { rows, items } = check([
      ['A1', 9_990, 8_000, '01.12.2026', 0, 4_172],
      ['A1', 4_790, null, null, 1, 1],
      ['Z9', 100, null, null, 1, 1],
      ['C3', 100, null, null, 1, 1],
      [null, null, null, null, 5, null],
    ]);
    expect(rows.map((row) => codes(row.issues))).toEqual([
      [
        'price_change_over_threshold',
        'sales_volume_zero',
        'regular_price_below_price',
        'promo_ended',
      ],
      ['duplicate_in_file'],
      ['sku_not_found'],
      ['sku_archived'],
      ['value_required', 'value_required', 'purchase_price_missing'],
    ]);
    expect(rows[0]?.action).toBe(ImportRowAction.Update);
    expect(rows[0]?.issues[0]?.params).toEqual({
      previous: 4_790,
      current: 9_990,
      change_percent: 108.6,
      threshold_percent: 30,
    });
    expect(rows[1]?.issues[0]?.params).toEqual({ code: 'A1', first_row: 2 });
    expect(
      rows.slice(1).every((row) => row.action === ImportRowAction.Invalid),
    ).toBe(true);
    expect(items).toHaveLength(1);
  });

  it('does not put commercial raw values into issue params', () => {
    const { rows } = check([['A1', 4_790, null, null, 'много', -5]]);
    expect(
      rows[0]?.issues.map((issue) => [issue.code, issue.cell, issue.params]),
    ).toEqual([
      ['invalid_number', 'E2', {}],
      ['must_be_non_negative', 'F2', {}],
    ]);
  });
});
