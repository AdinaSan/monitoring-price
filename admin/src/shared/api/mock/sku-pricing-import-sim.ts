import type { ImportColumns, ImportIssue, Sku, SkuPricingImportRow } from "../types";
import type { CatalogState } from "./catalog-state";
import type { LocationState } from "./locations-state";
import { mockPriceOf, priceKey, type SkuPricingState } from "./sku-pricing-state";

const FIRST_DATA_ROW = 2;
const PRICE_ROWS = 14;
const SALES_ROWS = 12;
/** Строк файла, где цена или объём отличаются от записанных. */
const CHANGED_PERIOD = 4;
const PRICE_STEP = 500;
const VOLUME_STEP = 40;

export const PRICE_SHEET_COLUMNS: ImportColumns = {
  mapped: [
    { key: "store_code", letter: "A", header: "Код магазина*" },
    { key: "sap_code", letter: "B", header: "Сап код*" },
    { key: "our_price", letter: "C", header: "Розн цена Korzinka*" },
    { key: "our_regular_price", letter: "D", header: "Цена без промо Korzinka" },
    { key: "our_promo_until", letter: "E", header: "Период действия промо (вкл-но)" },
  ],
  ignored: [],
  missing: [],
};
export const SALES_SHEET_COLUMNS: ImportColumns = {
  mapped: [
    { key: "sap_code", letter: "A", header: "Сап код*" },
    { key: "sales_volume", letter: "B", header: "Объём продаж*" },
    { key: "purchase_price", letter: "C", header: "Закупочная цена" },
  ],
  ignored: [],
  missing: [],
};

const NO_VALUES = {
  our_store_id: null,
  store_code: null,
  store_name: null,
  price: null,
  regular_price: null,
  promo_until: null,
  sales_volume: null,
  purchase_price: null,
} as const;

const skuFields = (sku: Sku) => ({ sku_id: sku.id, sku_code: sku.code, sku_name: sku.name });

const notFound = (
  code: "our_store_not_found" | "sku_not_found",
  column: string,
  header: string,
  cell: string,
  value: string,
): ImportIssue => ({ severity: "error", code, column, header, cell, params: { code: value } });

/** Лист «Цены»: первый магазин, часть цен новая и изменённая; с «error» — неизвестный магазин и SKU. */
export function simulatePriceRows(
  catalog: CatalogState,
  locations: LocationState,
  state: SkuPricingState,
  withErrors: boolean,
): SkuPricingImportRow[] {
  const store = locations.ourStores[0];
  if (!store) return [];
  return catalog.skus.slice(0, PRICE_ROWS).map((sku, index) => {
    const row = index + FIRST_DATA_ROW;
    const current = state.prices.get(priceKey(store.id, sku.id));
    const base = current?.price ?? mockPriceOf(index + 1);
    const price = index % CHANGED_PERIOD === 0 ? base + PRICE_STEP : base;
    const unknownStore = withErrors && index === 2;
    const unknownSku = withErrors && index === 5;
    const issues = [
      ...(unknownStore
        ? [notFound("our_store_not_found", "store_code", "Код магазина*", `A${row}`, "K999")]
        : []),
      ...(unknownSku
        ? [notFound("sku_not_found", "sap_code", "Сап код*", `B${row}`, "119999")]
        : []),
    ];
    const same = current?.price === price && current.regularPrice === null;
    return {
      row_number: row,
      key: unknownSku ? "119999" : sku.code,
      action:
        issues.length > 0
          ? "invalid"
          : current === undefined
            ? "create"
            : same
              ? "unchanged"
              : "update",
      status: issues.length > 0 ? "error" : "ok",
      issues,
      values: {
        ...NO_VALUES,
        ...(unknownSku ? { sku_id: null, sku_code: "119999", sku_name: null } : skuFields(sku)),
        sheet: "prices",
        sheet_row: row,
        our_store_id: unknownStore ? null : store.id,
        store_code: unknownStore ? "K999" : store.code,
        store_name: unknownStore ? null : store.name,
        price,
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

/** Лист «Продажи»: объём и закуп; одна строка без закупа — предупреждение. */
export function simulateSalesRows(
  catalog: CatalogState,
  state: SkuPricingState,
): SkuPricingImportRow[] {
  return catalog.skus.slice(0, SALES_ROWS).map((sku, index) => {
    const row = index + FIRST_DATA_ROW;
    const current = state.sales.get(sku.id);
    const volume = (current?.volume ?? 1_000) + (index % CHANGED_PERIOD === 0 ? VOLUME_STEP : 0);
    const noPurchase = index === 7;
    const issues: ImportIssue[] = noPurchase
      ? [
          {
            severity: "warning",
            code: "purchase_price_missing",
            column: "purchase_price",
            header: "Закупочная цена",
            cell: `C${row}`,
            params: {},
          },
        ]
      : [];
    return {
      row_number: row,
      key: sku.code,
      action: current === undefined ? "create" : "update",
      status: noPurchase ? "warning" : "ok",
      issues,
      values: {
        ...NO_VALUES,
        ...skuFields(sku),
        sheet: "sales",
        sheet_row: row,
        sales_volume: volume,
        purchase_price: noPurchase ? null : (current?.purchasePrice ?? 9_000),
        previous:
          current === undefined
            ? null
            : {
                price: null,
                regular_price: null,
                promo_until: null,
                sales_volume: current.volume,
                purchase_price: current.purchasePrice,
              },
      },
    };
  });
}
