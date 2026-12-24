import type { ApiClient } from "@pm/api-client";
import { requireData } from "../client";
import type { ReviewApi } from "../review-api";

/** «Проверка» поверх сгенерированного клиента. */
/** Тело передачи и утверждения: согласие на неотмеченные товары уходит, только когда оно дано. */
const consentBody = (version: number, acceptNotMarked?: boolean) =>
  acceptNotMarked === true ? { version, accept_not_marked: true } : { version };

export function createRealReviewApi(api: ApiClient): ReviewApi {
  const path = (id: string) => ({ params: { path: { id } } });
  return {
    listReviewStores: async (query) =>
      requireData(await api.GET("/api/v1/admin/review/stores", { params: { query } })).items,
    listReviewRows: async (taskId, filter) =>
      requireData(
        await api.GET("/api/v1/admin/review/stores/{id}/rows", {
          params: { path: { id: taskId }, query: { filter } },
        }),
      ).items,
    getRowHistory: async (rowId) =>
      requireData(await api.GET("/api/v1/admin/rows/{id}/history", path(rowId))),
    acceptRow: async (rowId, body) =>
      requireData(await api.POST("/api/v1/admin/rows/{id}/accept", { ...path(rowId), body })),
    returnRow: async (rowId, body) =>
      requireData(await api.POST("/api/v1/admin/rows/{id}/return", { ...path(rowId), body })),
    thankRow: async (rowId, body) =>
      requireData(await api.POST("/api/v1/admin/rows/{id}/thanks", { ...path(rowId), body })),
    acceptRows: async (body) =>
      requireData(await api.POST("/api/v1/admin/rows/accept-bulk", { body })),
    sendToApproval: async (taskId, version, acceptNotMarked) => {
      await api.POST("/api/v1/admin/review/stores/{id}/send-to-approval", {
        ...path(taskId),
        body: consentBody(version, acceptNotMarked),
      });
    },
    approveStore: async (taskId, version, acceptNotMarked) => {
      await api.POST("/api/v1/admin/review/stores/{id}/approve", {
        ...path(taskId),
        body: consentBody(version, acceptNotMarked),
      });
    },
  };
}
