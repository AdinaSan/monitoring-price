import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { MetricsApi } from "../metrics-api";

/** Метрики и формулы поверх сгенерированного клиента. */
export function createRealMetricsApi(api: ApiClient): MetricsApi {
  return {
    listMetrics: async () => requireData(await api.GET("/api/v1/admin/metrics")).items,
    getFormulaCatalog: async () => requireData(await api.GET("/api/v1/admin/metrics/catalog")),
    checkFormula: async (formula) =>
      requireData(await api.POST("/api/v1/admin/metrics/check", { body: { formula } })),
    createMetric: async (body) => requireData(await api.POST("/api/v1/admin/metrics", { body })),
    updateMetric: async (code, body) =>
      requireData(
        await api.PATCH("/api/v1/admin/metrics/{code}", { params: { path: { code } }, body }),
      ),
    resetMetric: async (code) =>
      requireData(
        await api.POST("/api/v1/admin/metrics/{code}/reset", { params: { path: { code } } }),
      ),
    deleteMetric: async (code) => {
      await api.DELETE("/api/v1/admin/metrics/{code}", { params: { path: { code } } });
    },
    previewMetric: async (body) =>
      requireData(await api.POST("/api/v1/admin/metrics/preview", { body })),
  };
}
