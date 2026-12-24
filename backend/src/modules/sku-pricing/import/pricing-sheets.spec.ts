import {
  XlsxFileError,
  XlsxFileFailure,
  type XlsxRow,
  type XlsxSheet,
} from '../../../common/xlsx/xlsx.types';
import { ImportRowAction } from '../../../common/enums';
import { checkPriceRows } from './price-rows';
import { readPricingSheets } from './pricing-sheets';
import { checkSalesRows } from './sales-rows';

const PRICES: XlsxRow[] = [
  ['Код магазина*', 'Сап код*', 'Розн цена Korzinka*', 'Цена без промо'],
  ['к 097', 104233, '4 790', 5490],
  ['K097', '104234', 100, 90],
  ['K097', '104233', 1.5, null],
  ['K999', '1', 0, null],
];
const SALES: XlsxRow[] = [
  ['Сап код', 'Объём продаж 12.09 - 22.09', 'Закупочная цена'],
  ['104233', '4499,482', 4172.5],
  ['104233', 0, 0],
];
const sheet = (name: string, rows: XlsxRow[]): XlsxSheet => ({ name, rows });
const failure = (sheets: XlsxSheet[]): XlsxFileFailure | null => {
  try {
    readPricingSheets(sheets);
    return null;
  } catch (error: unknown) {
    if (error instanceof XlsxFileError) return error.reason;
    throw error;
  }
};
const SKUS = new Map(
  ['104233', '104234'].map((code) => [
    code,
    { id: `id-${code}`, code, name: code, archived: false },
  ]),
);

describe('«Цены и продажи» sheets', () => {
  it('finds both sheets by name or by columns; examples are skipped', () => {
    const both = readPricingSheets([
      sheet('Пример. Цены', PRICES),
      sheet('Продажи', SALES),
      sheet('Лист3', PRICES),
    ]);
    expect(both.prices?.sheetName).toBe('Лист3');
    expect(both.sales?.sheetName).toBe('Продажи');
  });

  it('accepts one sheet; a header-only sheet counts as absent', () => {
    const only = readPricingSheets([
      sheet('Цены', PRICES.slice(0, 1)),
      sheet('Продажи', SALES),
      sheet('Пример. Цены', PRICES),
    ]);
    expect(only.prices).toBeNull();
    expect(only.sales?.rows).toHaveLength(2);
  });

  it('rejects a named sheet without required columns, an empty and a foreign file', () => {
    const typo: XlsxRow[] = [['Код маг', 'Сап код', 'Розн цена Korzinka']];
    expect(
      failure([
        sheet('Цены', [...typo, ['K097', '1', 5]]),
        sheet('Продажи', SALES),
      ]),
    ).toBe(XlsxFileFailure.MissingColumns);
    expect(failure([sheet('Цены', PRICES.slice(0, 1))])).toBe(
      XlsxFileFailure.NoDataRows,
    );
    expect(failure([sheet('Лист1', [['Бренд'], ['X']])])).toBe(
      XlsxFileFailure.MissingColumns,
    );
  });

  it('checks price rows: codes, numbers, repeats, price without promo', () => {
    const table = readPricingSheets([sheet('Цены', PRICES)]).prices;
    if (table === null) throw new Error('no prices');
    const rows = checkPriceRows({
      table,
      storeByCode: new Map([
        ['K097', { id: 's1', code: 'K097', name: 'K', archivedAt: null }],
      ]),
      skuByCode: SKUS,
      currentByKey: new Map([
        ['s1:id-104233', { price: 4790, regularPrice: 5490, promoUntil: null }],
      ]),
      thresholdPercent: 30,
    });
    expect(rows.map((row) => row.action)).toEqual([
      ImportRowAction.Unchanged,
      ImportRowAction.Create,
      ImportRowAction.Invalid,
      ImportRowAction.Invalid,
    ]);
    expect(rows.map((row) => row.issues.map((issue) => issue.code))).toEqual([
      [],
      ['regular_price_below_price'],
      ['invalid_integer', 'duplicate_in_file'],
      ['must_be_positive', 'our_store_not_found', 'sku_not_found'],
    ]);
    expect(rows[0]?.values.store_code).toBe('K097');
  });

  it('checks sales rows and keeps the purchase price when its column is absent', () => {
    const current = new Map([
      [
        'id-104233',
        { salesQty: 1, purchasePrice: 77, periodFrom: null, periodTo: null },
      ],
    ]);
    const check = (rows: XlsxRow[]) => {
      const table = readPricingSheets([sheet('Продажи', rows)]).sales;
      if (table === null) throw new Error('no sales');
      return checkSalesRows({
        table,
        skuByCode: SKUS,
        currentBySku: current,
        period: { from: null, to: null },
      });
    };
    const [good, repeat] = check(SALES);
    expect(good?.action).toBe(ImportRowAction.Update);
    expect(good?.values).toMatchObject({
      sales_volume: 4499.482,
      purchase_price: 4172.5,
    });
    expect(repeat?.issues.map((issue) => issue.code)).toEqual([
      'purchase_price_missing',
      'sales_volume_zero',
      'duplicate_in_file',
    ]);
    const [kept] = check(SALES.slice(0, 2).map((row) => row.slice(0, 2)));
    expect(kept?.values.purchase_price).toBe(77);
  });
});
