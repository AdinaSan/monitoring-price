import { createApiClient, UnexpectedResponseError } from "@pm/api-client";
import { env } from "@/shared/config/env";
import { notifyUnauthorized } from "./unauthorized";

/**
 * Клиент для всех запросов после входа: cookie-сессия, любой 401 сообщает приложению (сброс сессии → экран входа).
 * Пути в сгенерированной схеме уже содержат `/api/v1/...`, поэтому `baseUrl` — только origin (пусто = тот же origin).
 */
export const apiClient = createApiClient({
  baseUrl: env.apiBaseUrl,
  auth: "cookie",
  onUnauthorized: () => notifyUnauthorized(),
});

/**
 * Клиент входа, выхода и `GET /me`: 401 здесь — штатный ответ (неверный пароль, нет сессии), его разбирает вызывающий.
 * Без этого 401 от `/me` сбрасывал бы запрос `/me` по кругу.
 */
export const sessionClient = createApiClient({ baseUrl: env.apiBaseUrl, auth: "cookie" });

/** Тело успешного ответа; пустое тело там, где контракт его обещает, — ошибка сервера. */
export function requireData<T>(result: { data?: T }): T {
  if (result.data === undefined) {
    throw new UnexpectedResponseError({ status: 200, statusText: "Empty body", requestId: null });
  }
  return result.data;
}
