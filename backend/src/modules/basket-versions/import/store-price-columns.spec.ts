import {
  detectStorePriceColumns,
  mapStorePrices,
  StorePriceKind,
} from './store-price-columns';

const STORES = [
  { id: 'k097', code: 'K097' },
  { id: 'k083', code: 'K083' },
];

describe('store price columns (BE-2.17)', () => {
  const columns = detectStorePriceColumns(
    [
      { index: 12, letter: 'M', header: 'РЦ К097' },
      { index: 13, letter: 'N', header: 'Цена без промо K097' },
      { index: 14, letter: 'O', header: 'K083' },
      { index: 15, letter: 'P', header: 'K999' },
      { index: 16, letter: 'Q', header: 'Havas' },
    ],
    STORES,
  );

  it('finds price and regular columns by store code, Cyrillic К included; unknown codes are skipped', () => {
    expect(
      columns.map((column) => [column.letter, column.code, column.kind]),
    ).toEqual([
      ['M', 'K097', StorePriceKind.Price],
      ['N', 'K097', StorePriceKind.Regular],
      ['O', 'K083', StorePriceKind.Price],
    ]);
  });

  it('reads prices of a row; an empty price means the store has no price in this row', () => {
    const row = {
      rowNumber: 5,
      cells: new Map<string, null>(),
      extra: new Map<string, number | string | null>([
        ['M', 12_900],
        ['N', 14_900],
        ['O', null],
      ]),
    };
    expect(mapStorePrices(row, columns)).toEqual({
      prices: [
        {
          our_store_id: 'k097',
          code: 'K097',
          price: 12_900,
          regular_price: 14_900,
        },
      ],
      issues: [],
    });
  });

  it('reports an invalid price in the cell', () => {
    const row = {
      rowNumber: 6,
      cells: new Map<string, null>(),
      extra: new Map<string, number | string | null>([['O', 'abc']]),
    };
    const { prices, issues } = mapStorePrices(row, columns);
    expect(prices).toEqual([]);
    expect(issues[0]).toMatchObject({ cell: 'O6', column: 'store_price:K083' });
  });
});
