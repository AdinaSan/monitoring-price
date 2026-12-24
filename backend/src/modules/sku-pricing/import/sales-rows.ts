import { ImportRowAction } from '../../../common/enums';
import type { CatalogSku } from '../../basket-versions/import/basket-row.checks';
import { readNumber, readText } from '../../imports/cells/cell-parsers';
import {
  cellLocation,
  type ImportTable,
} from '../../imports/columns/import-table';
import {
  hasErrors,
  type PreparedImportRow,
} from '../../imports/import-summary';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import { importIssue } from '../../imports/issues/import-issue';
import { SKU_PRICING_LIMITS } from '../sku-pricing.constants';
import { sameSales, type SalesValues } from '../sku-pricing.types';
import { requiredKeys, rowReader } from './row-reader';
import { skuCodeIssues } from './sku-code.checks';
import {
  PricingSheet,
  SALES_COLUMNS,
  SalesColumn as C,
} from './sku-pricing.columns';
import type { SkuPricingImportValues } from './sku-pricing.kind';

const VOLUME_RULE = {
  sign: 'non_negative',
  scale: SKU_PRICING_LIMITS.SALES_VOLUME_SCALE,
  max: SKU_PRICING_LIMITS.SALES_VOLUME_MAX,
} as const;
const PURCHASE_RULE = {
  sign: 'non_negative',
  scale: SKU_PRICING_LIMITS.PURCHASE_PRICE_SCALE,
  max: SKU_PRICING_LIMITS.PURCHASE_PRICE_MAX,
} as const;

const REQUIRED = requiredKeys(SALES_COLUMNS);

export interface SalesRowsContext {
  readonly table: ImportTable<C>;
  readonly skuByCode: ReadonlyMap<string, CatalogSku>;
  /** Записанные продажи по id SKU. */
  readonly currentBySku: ReadonlyMap<string, SalesValues>;
  readonly period: { readonly from: string | null; readonly to: string | null };
}

/**
 * Лист «Продажи»: объём ≥ 0 (3 знака), закуп ≥ 0 (4 знака); 0 или пусто в закупе — «не указан»
 * с предупреждением, как в файле корзины (Q-35). Колонки закупа нет — записанный закуп остаётся.
 */
export function checkSalesRows(
  ctx: SalesRowsContext,
): PreparedImportRow<SkuPricingImportValues>[] {
  const hasPurchase = ctx.table.columns.has(C.PurchasePrice);
  const firstRowByCode = new Map<string, number>();
  return ctx.table.rows.map((row) => {
    const { rowNumber } = row;
    const at = (key: C) => cellLocation(ctx.table, key, rowNumber);
    const { read, issues } = rowReader(row, ctx.table, REQUIRED);
    const skuCode = read(C.SapCode, readText);
    const volume = read(C.SalesVolume, (cell) => readNumber(cell, VOLUME_RULE));
    const issuesBefore = issues.length;
    const rawPurchase = read(C.PurchasePrice, (cell) =>
      readNumber(cell, PURCHASE_RULE),
    );
    const purchaseMissing = rawPurchase === null || rawPurchase === 0;
    if (hasPurchase && purchaseMissing && issues.length === issuesBefore) {
      issues.push(
        importIssue(ImportIssueCode.PurchasePriceMissing, at(C.PurchasePrice)),
      );
    }
    if (volume === 0) {
      issues.push(
        importIssue(ImportIssueCode.SalesVolumeZero, at(C.SalesVolume)),
      );
    }
    const sku = skuCode === null ? undefined : ctx.skuByCode.get(skuCode);
    issues.push(...skuCodeIssues(skuCode, sku, at(C.SapCode)));
    if (skuCode !== null) {
      const firstRow = firstRowByCode.get(skuCode);
      if (firstRow === undefined) firstRowByCode.set(skuCode, rowNumber);
      else {
        issues.push(
          importIssue(ImportIssueCode.DuplicateInFile, at(C.SapCode), {
            code: skuCode,
            first_row: firstRow,
          }),
        );
      }
    }
    const current =
      sku === undefined ? undefined : ctx.currentBySku.get(sku.id);
    const purchasePrice = hasPurchase
      ? purchaseMissing
        ? null
        : rawPurchase
      : (current?.purchasePrice ?? null);
    const next =
      volume === null || hasErrors(issues)
        ? null
        : {
            salesQty: volume,
            purchasePrice,
            periodFrom: ctx.period.from,
            periodTo: ctx.period.to,
          };
    return {
      rowNumber,
      key: skuCode,
      action:
        next === null
          ? ImportRowAction.Invalid
          : current === undefined
            ? ImportRowAction.Create
            : sameSales(current, next)
              ? ImportRowAction.Unchanged
              : ImportRowAction.Update,
      issues,
      values: {
        sheet: PricingSheet.Sales,
        sheet_row: rowNumber,
        our_store_id: null,
        store_code: null,
        store_name: null,
        sku_id: sku?.id ?? null,
        sku_code: skuCode,
        sku_name: sku?.name ?? null,
        price: null,
        regular_price: null,
        promo_until: null,
        sales_volume: volume,
        purchase_price: purchasePrice,
        previous:
          current === undefined
            ? null
            : {
                price: null,
                regular_price: null,
                promo_until: null,
                sales_volume: current.salesQty,
                purchase_price: current.purchasePrice,
              },
      },
    };
  });
}
