import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { ExportsApi } from "../exports-api";
import { fileNameFromDisposition } from "./multipart";

const FALLBACK_NAME = "export.xlsx";

/** Выгрузки поверх сгенерированного клиента; файл — как blob с именем из `Content-Disposition`. */
export function createRealExportsApi(api: ApiClient): ExportsApi {
  const path = (id: string) => ({ params: { path: { id } } });
  return {
    previewExport: async (query) =>
      requireData(await api.GET("/api/v1/admin/exports/preview", { params: { query } })),
    createExport: async (body) => requireData(await api.POST("/api/v1/admin/exports", { body })),
    listExports: async () => requireData(await api.GET("/api/v1/admin/exports")).items,
    downloadExport: async (id) => {
      const result = await api.GET("/api/v1/admin/exports/{id}/file", {
        ...path(id),
        parseAs: "blob",
      });
      return {
        blob: requireData(result),
        fileName:
          fileNameFromDisposition(result.response.headers.get("content-disposition")) ??
          FALLBACK_NAME,
      };
    },
    retryExport: async (id) =>
      requireData(await api.POST("/api/v1/admin/exports/{id}/retry", path(id))),
    revokeExportLinks: async (id) =>
      requireData(await api.POST("/api/v1/admin/exports/{id}/revoke-links", path(id))),
  };
}
