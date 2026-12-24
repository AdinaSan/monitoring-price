import type { ImportReportRequest } from "./imports-api";
import type { DownloadedFile } from "./types-baskets";
import type {
  SaveSkuStorePriceRequest,
  SkuPricingImportSession,
  SkuPricingImportUpload,
  SkuPricingStatus,
  SkuSales,
  SkuStorePrice,
  SkuStorePricePage,
  SkuStorePricesQuery,
} from "./types-sku-pricing";

/**
 * «Цены и продажи» — один файл на все корзины (`/admin/sku-pricing`, `/admin/our-stores/{id}/sku-prices`),
 * только `settings.manage`. Объём продаж и закуп приходят лишь с правом `purchase_price.view`.
 */
export interface SkuPricingApi {
  /** `GET /admin/sku-pricing/status`: когда обновлялись цены и продажи, чего не хватает наборам. */
  getSkuPricingStatus: () => Promise<SkuPricingStatus>;
  /** `GET /admin/our-stores/{id}/sku-prices`: SKU с ценой магазина или (`has_price=false`) без неё. */
  listSkuStorePrices: (
    ourStoreId: string,
    query: SkuStorePricesQuery,
  ) => Promise<SkuStorePricePage>;
  /** `PUT …/sku-prices/{skuId}`: 409 `CATALOG_ITEM_ARCHIVED`, 422 `LOCATION_ARCHIVED` / `VALIDATION_FAILED`. */
  saveSkuStorePrice: (
    ourStoreId: string,
    skuId: string,
    body: SaveSkuStorePriceRequest,
  ) => Promise<SkuStorePrice>;
  /** `DELETE …/sku-prices/{skuId}`. */
  removeSkuStorePrice: (ourStoreId: string, skuId: string) => Promise<void>;
  /** `GET /admin/sku-pricing/sales/{skuId}`: продаж нет — `null` в значениях. */
  getSkuSales: (skuId: string) => Promise<SkuSales>;
  /** `GET /admin/sku-pricing/import/template`. */
  downloadSkuPricingTemplate: () => Promise<DownloadedFile>;
  /** `POST /admin/sku-pricing/imports` (multipart). */
  uploadSkuPricingImport: (upload: SkuPricingImportUpload) => Promise<SkuPricingImportSession>;
  /** `GET /admin/sku-pricing/imports/{importId}`. */
  getSkuPricingImport: (
    importId: string,
    request: ImportReportRequest,
  ) => Promise<SkuPricingImportSession>;
  /** `POST …/imports/{importId}/apply`: идемпотентно. */
  applySkuPricingImport: (importId: string) => Promise<SkuPricingImportSession>;
  /** `DELETE …/imports/{importId}`. */
  discardSkuPricingImport: (importId: string) => Promise<void>;
}
