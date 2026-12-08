import type {
  EanBinding,
  ScanLookup,
  ScanTaskRow,
} from '../entities/scan.entities';
import { ScanResultKind } from '../scan.constants';
import { canonicalCatalogEan } from './ean';

/** Строка задания, чей `sku.ean` (после нормализации) равен штрихкоду. */
export function findRowByEan(
  rows: readonly ScanTaskRow[],
  ean: string,
): ScanTaskRow | undefined {
  return rows.find((row) => canonicalCatalogEan(row.skuEan) === ean);
}

/**
 * Порядок поиска: 1) штрихкод SKU одной из строк задания → `in_basket`; 2) привязка (ean, сеть,
 * регион) к SKU, который есть среди строк задания → `analog`; привязка к SKU другой корзины
 * пропускается; 3) `not_found`.
 */
export function lookupScan(
  ean: string,
  rows: readonly ScanTaskRow[],
  binding: EanBinding | undefined,
): ScanLookup {
  const own = findRowByEan(rows, ean);
  if (own !== undefined) {
    return { kind: ScanResultKind.InBasket, rowId: own.rowId };
  }
  const target =
    binding === undefined
      ? undefined
      : rows.find((row) => row.skuId === binding.skuId);
  if (binding !== undefined && target !== undefined) {
    return {
      kind: ScanResultKind.Analog,
      rowId: target.rowId,
      sourceRowId: binding.sourceRowId,
    };
  }
  return { kind: ScanResultKind.NotFound };
}
