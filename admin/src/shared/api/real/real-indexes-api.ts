import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { IndexesApi } from "../indexes-api";
import { buildFormData, formDataSerializer } from "./multipart";

/** «Индексы» и прошлые волны поверх сгенерированного клиента; файл прошлой волны — multipart. */
export function createRealIndexesApi(api: ApiClient): IndexesApi {
  return {
    getBasketIndexes: async (query) =>
      requireData(await api.GET("/api/v1/admin/indexes/baskets", { params: { query } })),
    getIndexReport: async (query) =>
      requireData(await api.GET("/api/v1/admin/indexes", { params: { query } })),
    getCategoryReport: async (query) =>
      requireData(await api.GET("/api/v1/admin/indexes/report", { params: { query } })),
    getIndexTrend: async (query) =>
      requireData(await api.GET("/api/v1/admin/indexes/trend", { params: { query } })),
    getIndexContributions: async (query) =>
      requireData(await api.GET("/api/v1/admin/indexes/contributions", { params: { query } })),
    getMarketMedian: async (query) =>
      requireData(await api.GET("/api/v1/admin/indexes/market-median", { params: { query } })),
    recalculatePi: async (waveId) =>
      requireData(await api.POST("/api/v1/admin/pi/recalculate", { body: { wave_id: waveId } })),
    listHistoryWaves: async (query) =>
      requireData(await api.GET("/api/v1/admin/history-waves", { params: { query } })),
    deleteHistoryWave: async (id) => {
      await api.DELETE("/api/v1/admin/history-waves/{id}", { params: { path: { id } } });
    },
    uploadHistoryImport: async ({ file, basket_id, region_id, wave_date }) =>
      requireData(
        await api.POST("/api/v1/admin/history-waves/imports", {
          body: { file: file.name, basket_id, region_id, wave_date },
          bodySerializer: formDataSerializer(
            buildFormData(file, { basket_id, region_id, wave_date }),
          ),
        }),
      ),
    getHistoryImport: async (importId, { page, pageSize, filter }) =>
      requireData(
        await api.GET("/api/v1/admin/history-waves/imports/{importId}", {
          params: { path: { importId }, query: { page, page_size: pageSize, filter } },
        }),
      ),
    applyHistoryImport: async (importId) =>
      requireData(
        await api.POST("/api/v1/admin/history-waves/imports/{importId}/apply", {
          params: { path: { importId } },
        }),
      ),
    discardHistoryImport: async (importId) => {
      await api.DELETE("/api/v1/admin/history-waves/imports/{importId}", {
        params: { path: { importId } },
      });
    },
  };
}
