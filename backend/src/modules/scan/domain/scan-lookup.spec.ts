import type { ScanTaskRow } from '../entities/scan.entities';
import { ScanResultKind } from '../scan.constants';
import { findRowByEan, lookupScan } from './scan-lookup';

const rows: ScanTaskRow[] = [
  { rowId: 'row-milk', skuId: 'sku-milk', skuEan: '4780000000403' },
  { rowId: 'row-upc', skuId: 'sku-upc', skuEan: '036000291452' },
  { rowId: 'row-none', skuId: 'sku-none', skuEan: null },
];

describe('lookupScan', () => {
  it('finds a basket SKU by its catalog EAN', () => {
    expect(lookupScan('4780000000403', rows, undefined)).toEqual({
      kind: ScanResultKind.InBasket,
      rowId: 'row-milk',
    });
  });

  it('matches a catalog UPC-A against the EAN-13 form with a leading zero', () => {
    expect(findRowByEan(rows, '0036000291452')?.rowId).toBe('row-upc');
  });

  it('in_basket wins over a binding of the same code', () => {
    const result = lookupScan('4780000000403', rows, {
      skuId: 'sku-none',
      sourceRowId: 'row-none',
    });
    expect(result.kind).toBe(ScanResultKind.InBasket);
  });

  it('returns analog with the row of the bound SKU', () => {
    expect(
      lookupScan('4780098765437', rows, {
        skuId: 'sku-none',
        sourceRowId: 'row-src',
      }),
    ).toEqual({
      kind: ScanResultKind.Analog,
      rowId: 'row-none',
      sourceRowId: 'row-src',
    });
  });

  it('falls through to not_found when the bound SKU is not in this task', () => {
    expect(
      lookupScan('4780098765437', rows, {
        skuId: 'sku-other-basket',
        sourceRowId: null,
      }),
    ).toEqual({ kind: ScanResultKind.NotFound });
  });

  it('returns not_found without a binding', () => {
    expect(lookupScan('4780012345677', rows, undefined)).toEqual({
      kind: ScanResultKind.NotFound,
    });
  });
});
