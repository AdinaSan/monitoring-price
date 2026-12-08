import { UnexpectedResponseError, type ApiClient } from "@pm/api-client";
import type { z } from "zod";
import { linkAnalogResponseSchema, scanResultSchema } from "../contracts/scan";
import type { CollectionApi } from "./collection-api";

const HTTP_OK = 200;
const BODY_MISMATCH = "Body does not match the scan contract";

/**
 * Тело ответа сканера, проверенное схемой zod: в OpenAPI результат скана — один объект с `result`
 * и nullable-полями, а схема сужает его до размеченного объединения (`row_id` есть у найденных).
 * Тело не по контракту — `UnexpectedResponseError`.
 */
function parsed<T>(schema: z.ZodType<T>, result: { data?: unknown }): T {
  const checked = schema.safeParse(result.data);
  if (!checked.success) {
    throw new UnexpectedResponseError({
      status: HTTP_OK,
      statusText: BODY_MISMATCH,
      requestId: null,
    });
  }
  return checked.data;
}

/**
 * Эндпоинты сканера (BE-7.02) на сгенерированном клиенте: Bearer-токен, `X-Request-Id`, таймаут и
 * повтор после тихого входа на 401 делает `createApiClient`. Ошибки — `ApiError`, `NetworkError`,
 * `UnexpectedResponseError`. Контракт — `web-app/docs/scan-contract.md`.
 */
export function createHttpScanApi(
  client: ApiClient,
): Pick<CollectionApi, "scanBarcode" | "linkAnalog"> {
  return {
    scanBarcode: async (taskId, ean) =>
      parsed(
        scanResultSchema,
        await client.GET("/api/v1/app/tasks/{task_id}/scan/{ean}", {
          params: { path: { task_id: taskId, ean } },
        }),
      ),
    linkAnalog: async (taskId, ean, rowId) =>
      parsed(
        linkAnalogResponseSchema,
        await client.POST("/api/v1/app/tasks/{task_id}/scan/{ean}/analog", {
          params: { path: { task_id: taskId, ean } },
          body: { row_id: rowId },
        }),
      ),
  };
}
