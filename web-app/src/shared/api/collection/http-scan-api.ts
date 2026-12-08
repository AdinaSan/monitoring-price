import {
  ApiError,
  HttpHeader,
  NetworkError,
  UnexpectedResponseError,
  parseErrorBody,
} from "@pm/api-client";
import type { z } from "zod";
import { linkAnalogResponseSchema, scanResultSchema, type LinkAnalogBody } from "../contracts/scan";
import type { CollectionApi } from "./collection-api";

const HTTP_UNAUTHORIZED = 401;
const BEARER_SCHEME = "Bearer";
const CONTENT_TYPE_HEADER = "Content-Type";
const JSON_CONTENT_TYPE = "application/json";
const BODY_MISMATCH = "Body does not match the scan contract";

type HttpMethod = "GET" | "POST";

export interface HttpScanApiOptions {
  /** Origin API без `/api/v1` (как у сгенерированного клиента). */
  baseUrl: string;
  getToken: () => string | null;
  /** Тихий повторный вход на 401; `true` — запрос повторяется один раз с новым токеном. */
  refreshAuth: () => Promise<boolean>;
  timeoutMs: number;
  fetch?: typeof globalThis.fetch;
}

function scanPath(taskId: string, ean: string): string {
  return `/api/v1/app/tasks/${encodeURIComponent(taskId)}/scan/${encodeURIComponent(ean)}`;
}

/**
 * Эндпоинты сканера на `fetch`: в сгенерированном клиенте их ещё нет (бэкенд реализует их по
 * `docs/scan-contract.md`). Поведение как у `@pm/api-client`: Bearer-токен, `X-Request-Id`, таймаут,
 * один повтор после тихого входа на 401; ошибки — `ApiError`, `UnexpectedResponseError`, `NetworkError`.
 * Ответ проверяется схемой zod: тело не по контракту — `UnexpectedResponseError`.
 */
export function createHttpScanApi(
  options: HttpScanApiOptions,
): Pick<CollectionApi, "scanBarcode" | "linkAnalog"> {
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);

  async function refreshed(): Promise<boolean> {
    try {
      return await options.refreshAuth();
    } catch {
      return false;
    }
  }

  async function send(method: HttpMethod, path: string, body: unknown, requestId: string) {
    const attempt = () => {
      const headers = new Headers({ [HttpHeader.RequestId]: requestId });
      const token = options.getToken();
      if (token) headers.set(HttpHeader.Authorization, `${BEARER_SCHEME} ${token}`);
      if (body !== undefined) headers.set(CONTENT_TYPE_HEADER, JSON_CONTENT_TYPE);
      return doFetch(`${options.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? null : JSON.stringify(body),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    };
    try {
      const response = await attempt();
      if (response.status !== HTTP_UNAUTHORIZED || !(await refreshed())) return response;
      return await attempt();
    } catch (cause) {
      throw new NetworkError({ cause, requestId });
    }
  }

  async function request<T>(
    method: HttpMethod,
    path: string,
    schema: z.ZodType<T>,
    body?: unknown,
  ): Promise<T> {
    const sentId = crypto.randomUUID();
    const response = await send(method, path, body, sentId);
    const requestId = response.headers.get(HttpHeader.RequestId) ?? sentId;
    const json: unknown = await response.json().catch(() => null);
    const { status, statusText } = response;
    if (!response.ok) {
      const error = parseErrorBody(json);
      if (error) throw new ApiError({ body: error, status, requestId });
      throw new UnexpectedResponseError({ status, statusText, requestId });
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw new UnexpectedResponseError({ status, statusText: BODY_MISMATCH, requestId });
    }
    return parsed.data;
  }

  return {
    scanBarcode: (taskId, ean) => request("GET", scanPath(taskId, ean), scanResultSchema),
    linkAnalog: (taskId, ean, rowId) =>
      request("POST", `${scanPath(taskId, ean)}/analog`, linkAnalogResponseSchema, {
        row_id: rowId,
      } satisfies LinkAnalogBody),
  };
}
