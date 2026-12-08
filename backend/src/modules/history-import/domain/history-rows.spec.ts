import { ImportRowAction } from '../../../common/enums';
import type { XlsxRow } from '../../../common/xlsx/xlsx.types';
import { readImportTable } from '../../imports/columns/import-table';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import { HISTORY_COLUMNS } from '../history-import.constants';
import { competitorBlocks, matchBlocks } from './competitor-blocks';
import { mapHistoryRows } from './history-row.mapper';

/** Лист как в эталоне upd.xlsx: заголовок, «Розн цена» под конкурентом, строка PI, данные. */
const ROWS: XlsxRow[] = [
  [
    'КМ',
    'Сап код ',
    'Наименование SKU ',
    'Розн цена Korzinka',
    'Объём продаж (посл 10дн) ',
    'Оборот Korzinka ',
    'Havas',
    'Цена без акции (*)',
    'PI Конкурента X',
    'baraka',
    'Медиана рынка',
  ],
  [
    null,
    null,
    null,
    null,
    null,
    null,
    'Розн цена',
    'Цена без акции (*)',
    'PI Конкурента X',
    'Розн цена',
    null,
  ],
  [null, null, null, null, null, null, null, null, 0.98, null, null],
  [
    1,
    '101010102-00005',
    'Вода 1,5л',
    4790,
    70452,
    1,
    4900,
    0,
    '#DIV/0!',
    'Товар отсутствует',
    4900,
  ],
  [1, '101010102-00006', 'Вода 5л', 7890, 0, 1, 0, null, null, 8900.5, 8900],
  [1, '101010102-00005', 'Повтор', 4790, 1, 1, -5, null, null, null, null],
  [
    1,
    '999-unknown',
    'Нет в справочнике',
    100,
    1,
    1,
    90,
    null,
    null,
    null,
    null,
  ],
];

const sheets = [{ name: 'Лист1', rows: ROWS }];
const table = readImportTable(sheets, HISTORY_COLUMNS);
const chains = [
  { id: 'havas-id', name: 'Havas' },
  { id: 'baraka-id', name: 'Baraka' },
];

describe('past wave sheet in the upd.xlsx layout (BE-11.04)', () => {
  it('finds competitor blocks by «Розн цена» under the name', () => {
    expect(competitorBlocks(table, sheets)).toEqual([
      { name: 'Havas', letter: 'G' },
      { name: 'baraka', letter: 'J' },
    ]);
    const { matched, unknown } = matchBlocks(
      [
        ...competitorBlocks(table, sheets),
        { name: 'Korzinka Mini', letter: 'Z' },
      ],
      chains,
    );
    expect(matched.map((block) => block.chainId)).toEqual([
      'havas-id',
      'baraka-id',
    ]);
    expect(unknown.map((block) => block.name)).toEqual(['Korzinka Mini']);
  });

  it('maps rows: found prices, not found as null, errors and skipped SKUs', () => {
    const { matched } = matchBlocks(competitorBlocks(table, sheets), chains);
    const rows = mapHistoryRows(
      table,
      matched,
      new Map([
        ['101010102-00005', 'sku-1'],
        ['101010102-00006', 'sku-2'],
      ]),
    );
    expect(rows.map((row) => row.action)).toEqual([
      ImportRowAction.Create,
      ImportRowAction.Create,
      ImportRowAction.Invalid,
      ImportRowAction.Unchanged,
    ]);
    expect(rows[0]?.values).toMatchObject({
      sku_id: 'sku-1',
      our_price: 4790,
      sales_volume: 70452,
      prices: [
        { chain_id: 'havas-id', price: 4900 },
        { chain_id: 'baraka-id', price: null },
      ],
    });
    expect(rows[1]?.values.prices.map((price) => price.price)).toEqual([
      null,
      8900.5,
    ]);
    expect(rows[1]?.issues.map((issue) => issue.code)).toEqual([
      ImportIssueCode.SalesVolumeZero,
    ]);
    expect(rows[2]?.issues.map((issue) => issue.code)).toEqual([
      ImportIssueCode.DuplicateInFile,
      ImportIssueCode.MustBeNonNegative,
    ]);
    expect(rows[3]?.issues.map((issue) => issue.code)).toEqual([
      ImportIssueCode.SkuSkipped,
    ]);
  });
});
