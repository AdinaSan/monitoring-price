import type { ApiClient } from "@pm/api-client";
import type { CatalogApi } from "../catalog-api";
import { requireData } from "../client";

/** Справочник SKU и категории поверх сгенерированного клиента. */
export function createRealCatalogApi(api: ApiClient): CatalogApi {
  return {
    listCategories: async (query) =>
      requireData(await api.GET("/api/v1/admin/categories", { params: { query } })),
    createCategory: async (body) =>
      requireData(await api.POST("/api/v1/admin/categories", { body })),
    updateCategory: async (id, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/categories/{id}", { params: { path: { id } }, body }),
      ),
    archiveCategory: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/categories/{id}/archive", { params: { path: { id } } }),
      ),
    restoreCategory: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/categories/{id}/restore", { params: { path: { id } } }),
      ),
    listSkus: async (query) =>
      requireData(await api.GET("/api/v1/admin/skus", { params: { query } })),
    getSkuSets: async () => requireData(await api.GET("/api/v1/admin/skus/sets")),
    createSku: async (body) => requireData(await api.POST("/api/v1/admin/skus", { body })),
    updateSku: async (id, body) =>
      requireData(await api.PATCH("/api/v1/admin/skus/{id}", { params: { path: { id } }, body })),
    archiveSku: async (id) =>
      requireData(await api.POST("/api/v1/admin/skus/{id}/archive", { params: { path: { id } } })),
    restoreSku: async (id) =>
      requireData(await api.POST("/api/v1/admin/skus/{id}/restore", { params: { path: { id } } })),
  };
}
