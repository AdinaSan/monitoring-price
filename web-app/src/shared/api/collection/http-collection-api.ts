import { UnexpectedResponseError, type ApiClient } from "@pm/api-client";
import type { CollectionApi } from "./collection-api";

/** Имя файла фото в форме (сервер сам перекодирует в JPEG). */
const PHOTO_FILE_NAME = "photo.jpg";
/** Строки фото — через запятую (контракт `POST /app/photos`). */
const ROW_IDS_SEPARATOR = ",";

/** Тело успешного ответа; пустое тело там, где контракт его обещает, — ошибка сервера. */
function requireData<T>(result: { data?: T }): T {
  if (result.data === undefined) {
    throw new UnexpectedResponseError({ status: 200, statusText: "Empty body", requestId: null });
  }
  return result.data;
}

/**
 * Эндпоинты сбора на сгенерированном клиенте (`createApiClient` с `refreshAuth`: на 401 — тихий
 * повторный вход и один повтор запроса). Ошибки бросает клиент: `ApiError`, `NetworkError`,
 * `UnexpectedResponseError`.
 */
export function createHttpCollectionApi(
  client: ApiClient,
): Omit<CollectionApi, "scanBarcode" | "linkAnalog"> {
  return {
    getTasks: async () => requireData(await client.GET("/api/v1/app/tasks")),
    takeTask: async (taskId, body) =>
      requireData(
        await client.POST("/api/v1/app/tasks/{id}/take", {
          params: { path: { id: taskId } },
          body,
        }),
      ),
    releaseTask: async (taskId) => {
      await client.POST("/api/v1/app/tasks/{id}/release", { params: { path: { id: taskId } } });
    },
    finishTask: async (taskId) =>
      requireData(
        await client.POST("/api/v1/app/tasks/{id}/finish", { params: { path: { id: taskId } } }),
      ),
    getRows: async (taskId) =>
      requireData(
        await client.GET("/api/v1/app/tasks/{id}/rows", { params: { path: { id: taskId } } }),
      ),
    patchRow: async (rowId, body, idempotencyKey) =>
      requireData(
        await client.PATCH("/api/v1/app/rows/{id}", {
          params: { path: { id: rowId }, header: { "Idempotency-Key": idempotencyKey } },
          body,
        }),
      ),
    uploadPhoto: async (input) => {
      const form = new FormData();
      form.append("file", input.file, PHOTO_FILE_NAME);
      form.append("client_photo_id", input.clientPhotoId);
      form.append("row_ids", input.rowIds.join(ROW_IDS_SEPARATOR));
      form.append("taken_at", input.takenAt);
      return requireData(
        await client.POST("/api/v1/app/photos", {
          // Тело — готовая форма: fetch сам поставит multipart-границу.
          body: {
            client_photo_id: input.clientPhotoId,
            row_ids: input.rowIds.join(ROW_IDS_SEPARATOR),
            taken_at: input.takenAt,
          },
          bodySerializer: () => form,
        }),
      );
    },
    syncRows: async (items) =>
      requireData(await client.POST("/api/v1/app/sync/rows", { body: { items: [...items] } })),
    getPromoTypes: async () => requireData(await client.GET("/api/v1/app/promo-types")).items,
    markActual: async (body, idempotencyKey) =>
      requireData(
        await client.POST("/api/v1/app/rows/actual", {
          params: { header: { "Idempotency-Key": idempotencyKey } },
          body,
        }),
      ),
  };
}
