import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { CompetitorsApi } from "../competitors-api";
import { buildFormData, downloadedFile, formDataSerializer } from "./multipart";

const TEMPLATE_FALLBACK_NAME = "competitors-template.xlsx";

/** Конкуренты с маркетами и их загрузка xlsx поверх сгенерированного клиента. */
export function createRealCompetitorsApi(api: ApiClient): CompetitorsApi {
  return {
    listCompetitors: async (query) =>
      requireData(await api.GET("/api/v1/admin/competitors", { params: { query } })),
    createCompetitor: async (body) =>
      requireData(await api.POST("/api/v1/admin/competitors", { body })),
    addCompetitorStores: async (id, stores) =>
      requireData(
        await api.POST("/api/v1/admin/competitors/{id}/stores", {
          params: { path: { id } },
          body: { stores: [...stores] },
        }),
      ),
    downloadCompetitorsImportTemplate: async () =>
      downloadedFile(
        await api.GET("/api/v1/admin/competitors/import/template", { parseAs: "blob" }),
        TEMPLATE_FALLBACK_NAME,
      ),
    uploadCompetitorsImport: async (file) =>
      requireData(
        await api.POST("/api/v1/admin/competitors/imports", {
          body: { file: file.name },
          bodySerializer: formDataSerializer(buildFormData(file)),
        }),
      ),
    getCompetitorsImport: async (importId, { page, pageSize, filter }) =>
      requireData(
        await api.GET("/api/v1/admin/competitors/imports/{importId}", {
          params: { path: { importId }, query: { page, page_size: pageSize, filter } },
        }),
      ),
    applyCompetitorsImport: async (importId) =>
      requireData(
        await api.POST("/api/v1/admin/competitors/imports/{importId}/apply", {
          params: { path: { importId } },
        }),
      ),
    discardCompetitorsImport: async (importId) => {
      await api.DELETE("/api/v1/admin/competitors/imports/{importId}", {
        params: { path: { importId } },
      });
    },
  };
}
