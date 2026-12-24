import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { SkuPricingApi } from "../sku-pricing-api";
import { buildFormData, downloadedFile, formDataSerializer } from "./multipart";

const TEMPLATE_FALLBACK_NAME = "prices-and-sales-template.xlsx";

/** «Цены и продажи» поверх сгенерированного клиента. */
export function createRealSkuPricingApi(api: ApiClient): SkuPricingApi {
  return {
    getSkuPricingStatus: async () => requireData(await api.GET("/api/v1/admin/sku-pricing/status")),
    listSkuStorePrices: async (id, query) =>
      requireData(
        await api.GET("/api/v1/admin/our-stores/{id}/sku-prices", {
          params: { path: { id }, query },
        }),
      ),
    saveSkuStorePrice: async (id, skuId, body) =>
      requireData(
        await api.PUT("/api/v1/admin/our-stores/{id}/sku-prices/{skuId}", {
          params: { path: { id, skuId } },
          body,
        }),
      ),
    removeSkuStorePrice: async (id, skuId) => {
      await api.DELETE("/api/v1/admin/our-stores/{id}/sku-prices/{skuId}", {
        params: { path: { id, skuId } },
      });
    },
    getSkuSales: async (skuId) =>
      requireData(
        await api.GET("/api/v1/admin/sku-pricing/sales/{skuId}", { params: { path: { skuId } } }),
      ),
    downloadSkuPricingTemplate: async () =>
      downloadedFile(
        await api.GET("/api/v1/admin/sku-pricing/import/template", { parseAs: "blob" }),
        TEMPLATE_FALLBACK_NAME,
      ),
    uploadSkuPricingImport: async ({ file, ...period }) =>
      requireData(
        await api.POST("/api/v1/admin/sku-pricing/imports", {
          body: { file: file.name },
          bodySerializer: formDataSerializer(buildFormData(file, period)),
        }),
      ),
    getSkuPricingImport: async (importId, { page, pageSize, filter }) =>
      requireData(
        await api.GET("/api/v1/admin/sku-pricing/imports/{importId}", {
          params: { path: { importId }, query: { page, page_size: pageSize, filter } },
        }),
      ),
    applySkuPricingImport: async (importId) =>
      requireData(
        await api.POST("/api/v1/admin/sku-pricing/imports/{importId}/apply", {
          params: { path: { importId } },
        }),
      ),
    discardSkuPricingImport: async (importId) => {
      await api.DELETE("/api/v1/admin/sku-pricing/imports/{importId}", {
        params: { path: { importId } },
      });
    },
  };
}
