import { ImportRowAction } from '../../../common/enums';
import { percentChange } from '../../basket-versions/comparison/version-comparison';
import type { CatalogSku } from '../../basket-versions/import/basket-row.checks';
import { PRICE_RULE } from '../../basket-versions/import/basket-row.mapper';
import {
  readDate,
  readNumber,
  readText,
} from '../../imports/cells/cell-parsers';
import {
  cellLocation,
  type ImportTable,
} from '../../imports/columns/import-table';
import {
  hasErrors,
  type PreparedImportRow,
} from '../../imports/import-summary';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import {
  priceKey,
  samePrice,
  type StorePriceValues,
} from '../sku-pricing.types';
import { normalizeStoreCode } from '../store-code';
import { requiredKeys, rowReader } from './row-reader';
import { skuCodeIssues } from './sku-code.checks';
import {
  PRICE_COLUMNS,
  PriceColumn as C,
  PricingSheet,
} from './sku-pricing.columns';
import type { SkuPricingImportValues } from './sku-pricing.kind';

export interface PricingStore {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly archivedAt: Date | null;
}

export interface PriceRowsContext {
  readonly table: ImportTable<C>;
  /** Магазины по нормализованному коду, с архивными. */
  readonly storeByCode: ReadonlyMap<string, PricingStore>;
  readonly skuByCode: ReadonlyMap<string, CatalogSku>;
  /** Записанные цены по `priceKey`. */
  readonly currentByKey: ReadonlyMap<string, StorePriceValues>;
  /** Порог изменения цены, %: больше — предупреждение. */
  readonly thresholdPercent: number;
}

const REQUIRED = requiredKeys(PRICE_COLUMNS);
const readPrice = (cell: Parameters<typeof readNumber>[0]) =>
  readNumber(cell, PRICE_RULE);

/** Замечания к ценам — как в файле корзины: цена без акции ниже цены полки, скачок больше порога. */
function priceWarnings(
  next: { price: number | null; regularPrice: number | null },
  current: StorePriceValues | undefined,
  rowNumber: number,
  ctx: PriceRowsContext,
): ImportIssue[] {
  const issues: ImportIssue[] = [];
  const { price, regularPrice } = next;
  if (price !== null && regularPrice !== null && regularPrice < price) {
    issues.push(
      importIssue(
        ImportIssueCode.RegularPriceBelowPrice,
        cellLocation(ctx.table, C.OurRegularPrice, rowNumber),
        { price, regular_price: regularPrice },
      ),
    );
  }
  const change =
    price === null || current === undefined
      ? null
      : percentChange(current.price, price);
  if (change !== null && Math.abs(change) > ctx.thresholdPercent) {
    issues.push(
      importIssue(
        ImportIssueCode.PriceChangeOverThreshold,
        cellLocation(ctx.table, C.OurPrice, rowNumber),
        {
          previous: current?.price ?? null,
          current: price,
          change_percent: change,
          threshold_percent: ctx.thresholdPercent,
        },
      ),
    );
  }
  return issues;
}

/** Лист «Цены»: разбор ячеек, проверка магазина и SKU, сравнение с записанными ценами. */
export function checkPriceRows(
  ctx: PriceRowsContext,
): PreparedImportRow<SkuPricingImportValues>[] {
  const firstRowByKey = new Map<string, number>();
  return ctx.table.rows.map((row) => {
    const { rowNumber } = row;
    const { read, issues } = rowReader(row, ctx.table, REQUIRED);
    const rawStore = read(C.StoreCode, readText);
    const storeCode = rawStore === null ? null : normalizeStoreCode(rawStore);
    const skuCode = read(C.SapCode, readText);
    const price = read(C.OurPrice, readPrice);
    const regularPrice = read(C.OurRegularPrice, readPrice);
    const promoUntil = read(C.OurPromoUntil, readDate);
    const store =
      storeCode === null ? undefined : ctx.storeByCode.get(storeCode);
    const sku = skuCode === null ? undefined : ctx.skuByCode.get(skuCode);
    if (
      storeCode !== null &&
      (store === undefined || store.archivedAt !== null)
    ) {
      issues.push(
        importIssue(
          store === undefined
            ? ImportIssueCode.OurStoreNotFound
            : ImportIssueCode.OurStoreArchived,
          cellLocation(ctx.table, C.StoreCode, rowNumber),
          { code: storeCode },
        ),
      );
    }
    const skuAt = cellLocation(ctx.table, C.SapCode, rowNumber);
    issues.push(...skuCodeIssues(skuCode, sku, skuAt));
    if (storeCode !== null && skuCode !== null) {
      const key = priceKey(storeCode, skuCode);
      const firstRow = firstRowByKey.get(key);
      if (firstRow === undefined) firstRowByKey.set(key, rowNumber);
      else {
        issues.push(
          importIssue(ImportIssueCode.DuplicateInFile, skuAt, {
            code: `${storeCode} · ${skuCode}`,
            first_row: firstRow,
          }),
        );
      }
    }
    const current =
      store === undefined || sku === undefined
        ? undefined
        : ctx.currentByKey.get(priceKey(store.id, sku.id));
    issues.push(
      ...priceWarnings({ price, regularPrice }, current, rowNumber, ctx),
    );
    const next =
      price === null || hasErrors(issues)
        ? null
        : { price, regularPrice, promoUntil };
    return {
      rowNumber,
      key: skuCode,
      action:
        next === null
          ? ImportRowAction.Invalid
          : current === undefined
            ? ImportRowAction.Create
            : samePrice(current, next)
              ? ImportRowAction.Unchanged
              : ImportRowAction.Update,
      issues,
      values: {
        sheet: PricingSheet.Prices,
        sheet_row: rowNumber,
        our_store_id: store?.id ?? null,
        store_code: storeCode,
        store_name: store?.name ?? null,
        sku_id: sku?.id ?? null,
        sku_code: skuCode,
        sku_name: sku?.name ?? null,
        price,
        regular_price: regularPrice,
        promo_until: promoUntil,
        sales_volume: null,
        purchase_price: null,
        previous:
          current === undefined
            ? null
            : {
                price: current.price,
                regular_price: current.regularPrice,
                promo_until: current.promoUntil,
                sales_volume: null,
                purchase_price: null,
              },
      },
    };
  });
}
