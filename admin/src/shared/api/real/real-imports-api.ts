import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { ImportsApi } from "../imports-api";
import { buildFormData, downloadedFile, formDataSerializer } from "./multipart";

const TEMPLATE_FALLBACK_NAME = {
  sku: "sku-import-template.xlsx",
  basket: "basket-version-template.xlsx",
} as const;

/** Загрузки xlsx поверх сгенерированного клиента: multipart через `bodySerializer`, шаблон — как blob. */
export function createRealImportsApi(api: ApiClient): ImportsApi {
  return {
    downloadSkuImportTemplate: async () =>
      downloadedFile(
        await api.GET("/api/v1/admin/skus/import/template", { parseAs: "blob" }),
        TEMPLATE_FALLBACK_NAME.sku,
      ),
    downloadBasketImportTemplate: async () =>
      downloadedFile(
        await api.GET("/api/v1/admin/baskets/versions/import/template", { parseAs: "blob" }),
        TEMPLATE_FALLBACK_NAME.basket,
      ),
    uploadSkuImport: async (file) =>
      requireData(
        await api.POST("/api/v1/admin/skus/imports", {
          body: { file: file.name },
          bodySerializer: formDataSerializer(buildFormData(file)),
        }),
      ),
    getSkuImport: async (importId, { page, pageSize, filter }) =>
      requireData(
        await api.GET("/api/v1/admin/skus/imports/{importId}", {
          params: { path: { importId }, query: { page, page_size: pageSize, filter } },
        }),
      ),
    applySkuImport: async (importId) =>
      requireData(
        await api.POST("/api/v1/admin/skus/imports/{importId}/apply", {
          params: { path: { importId } },
        }),
      ),
    discardSkuImport: async (importId) => {
      await api.DELETE("/api/v1/admin/skus/imports/{importId}", {
        params: { path: { importId } },
      });
    },
    uploadBasketImport: async (basketId, upload) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/versions/imports", {
          params: { path: { id: basketId } },
          body: { file: upload.file.name },
          bodySerializer: formDataSerializer(
            buildFormData(upload.file, {
              valid_from: upload.valid_from,
              sales_period_from: upload.sales_period_from,
              sales_period_to: upload.sales_period_to,
            }),
          ),
        }),
      ),
    getBasketImport: async (basketId, importId, { page, pageSize, filter }) =>
      requireData(
        await api.GET("/api/v1/admin/baskets/{id}/versions/imports/{importId}", {
          params: {
            path: { id: basketId, importId },
            query: { page, page_size: pageSize, filter },
          },
        }),
      ),
    applyBasketImport: async (basketId, importId) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/versions/imports/{importId}/apply", {
          params: { path: { id: basketId, importId } },
        }),
      ),
    importRegionPrices: async (basketId, versionId, file, ourStoreId) =>
      requireData(
        await api.POST("/api/v1/admin/baskets/{id}/versions/{versionId}/store-prices/import", {
          params: { path: { id: basketId, versionId } },
          body: { file: file.name, our_store_id: ourStoreId },
          bodySerializer: formDataSerializer(buildFormData(file, { our_store_id: ourStoreId })),
        }),
      ),
    discardBasketImport: async (basketId, importId) => {
      await api.DELETE("/api/v1/admin/baskets/{id}/versions/imports/{importId}", {
        params: { path: { id: basketId, importId } },
      });
    },
  };
}
