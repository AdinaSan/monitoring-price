import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { SettingsApi } from "../settings-api";

/** Параметры системы и типы промо поверх сгенерированного клиента. */
export function createRealSettingsApi(api: ApiClient): SettingsApi {
  return {
    listParameters: async () => requireData(await api.GET("/api/v1/admin/params")).items,
    updateParameter: async (key, value) =>
      requireData(
        await api.PATCH("/api/v1/admin/params/{key}", {
          params: { path: { key } },
          body: { value },
        }),
      ),
    listPromoTypes: async (archive) =>
      requireData(await api.GET("/api/v1/admin/promo-types", { params: { query: { archive } } }))
        .items,
    createPromoType: async (body) =>
      requireData(await api.POST("/api/v1/admin/promo-types", { body })),
    updatePromoType: async (id, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/promo-types/{id}", { params: { path: { id } }, body }),
      ),
    reorderPromoTypes: async (ids) =>
      requireData(await api.PUT("/api/v1/admin/promo-types/order", { body: { ids: [...ids] } }))
        .items,
    deletePromoType: async (id) =>
      requireData(await api.DELETE("/api/v1/admin/promo-types/{id}", { params: { path: { id } } }))
        .outcome,
    restorePromoType: async (id) =>
      requireData(
        await api.POST("/api/v1/admin/promo-types/{id}/restore", { params: { path: { id } } }),
      ),
  };
}
