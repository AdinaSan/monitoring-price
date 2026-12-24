import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

// ── Наборы SKU ──
export type SkuSet = Schemas["SkuSet"];
export type SkuSetsOverview = Schemas["SkuSetsOverview"];
export type SkuSetSummary = SkuSetsOverview["items"][number];
export type SkuSetChange = NonNullable<Schemas["SkuImportSession"]["set_changes"]>[number];

/** Наборы в порядке показа. */
export const SKU_SETS = ["kvi", "skvi", "top", "first_price"] as const satisfies readonly SkuSet[];

// ── «Цены и продажи»: цены наших магазинов и продажи SKU, одни на все корзины ──
export type SkuPricingStatus = Schemas["SkuPricingStatus"];
export type SkuStorePrice = Schemas["SkuStorePrice"];
export type SkuStorePricePage = Schemas["SkuStorePricePage"];
export type SaveSkuStorePriceRequest = Schemas["SaveSkuStorePriceRequest"];
export type SkuStorePricesQuery = NonNullable<
  operations["skuStorePricesList"]["parameters"]["query"]
>;
export type SkuSetFilter = NonNullable<SkuStorePricesQuery["set"]>;
export type SkuSales = Schemas["SkuSales"];
export type SkuPricingImportSession = Schemas["SkuPricingImportSession"];
export type SkuPricingImportRow = Schemas["SkuPricingImportRow"];
export type SkuPricingImportResult = Schemas["SkuPricingImportResult"];
export type PricingSheet = Schemas["PricingSheet"];
export type PricingSheetReport = Schemas["PricingSheetReport"];

/** Поля формы загрузки «Цены и продажи» (multipart): период продаж необязателен. */
export interface SkuPricingImportUpload {
  file: File;
  sales_period_from?: string;
  sales_period_to?: string;
}
