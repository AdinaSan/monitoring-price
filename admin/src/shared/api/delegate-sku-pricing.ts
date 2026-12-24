import type { ResolveApi } from "./delegate";
import type { SkuPricingApi } from "./sku-pricing-api";

/** Делегат «Цен и продаж» (цены наших магазинов для всех корзин, продажи SKU, загрузка файла). */
export function delegateSkuPricing(resolve: ResolveApi): SkuPricingApi {
  return {
    getSkuPricingStatus: async () => (await resolve()).getSkuPricingStatus(),
    listSkuStorePrices: async (id, query) => (await resolve()).listSkuStorePrices(id, query),
    saveSkuStorePrice: async (id, skuId, body) =>
      (await resolve()).saveSkuStorePrice(id, skuId, body),
    removeSkuStorePrice: async (id, skuId) => (await resolve()).removeSkuStorePrice(id, skuId),
    getSkuSales: async (skuId) => (await resolve()).getSkuSales(skuId),
    downloadSkuPricingTemplate: async () => (await resolve()).downloadSkuPricingTemplate(),
    uploadSkuPricingImport: async (upload) => (await resolve()).uploadSkuPricingImport(upload),
    getSkuPricingImport: async (importId, request) =>
      (await resolve()).getSkuPricingImport(importId, request),
    applySkuPricingImport: async (importId) => (await resolve()).applySkuPricingImport(importId),
    discardSkuPricingImport: async (importId) =>
      (await resolve()).discardSkuPricingImport(importId),
  };
}
