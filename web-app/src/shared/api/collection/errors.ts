import { ApiError, getErrorMessage } from "@pm/api-client";
import type { Locale } from "@pm/i18n";
import type { z } from "zod";
import type { CollectionErrorCode } from "../contracts/collection";

/** Ошибка API с данным кодом (общий `ApiError` клиента: тело, статус, `details`). */
export function hasCollectionCode(error: unknown, code: CollectionErrorCode): error is ApiError {
  return error instanceof ApiError && error.code === code;
}

/** Разбирает `details` ошибки схемой; `null`, если тело не совпало с контрактом. */
export function readErrorDetails<T>(error: ApiError, schema: z.ZodType<T>): T | null {
  const parsed = schema.safeParse(error.details);
  return parsed.success ? parsed.data : null;
}

/** Текст для пользователя: сообщение бэкенда на нужном языке или запасной из словаря `errors`. */
export function collectionErrorMessage(error: unknown, locale: Locale): string {
  return getErrorMessage(error, locale);
}
