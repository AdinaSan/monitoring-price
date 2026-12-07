import { queryOptions, useQuery } from "@tanstack/react-query";
import { ERROR_CODES, isApiError } from "@pm/api-client";
import { adminApi, type Me } from "@/shared/api";
import { sessionKeys } from "../model/query-keys";

const SESSION_STALE_TIME_MS = 5 * 60 * 1000;
const HTTP_UNAUTHORIZED = 401;

/** `null` в кэше — «вышли»: после выхода запрос не повторяем, а сразу ведём на вход. */
export const meQueryOptions = queryOptions<Me | null>({
  queryKey: sessionKeys.me,
  queryFn: () => adminApi.me(),
  staleTime: SESSION_STALE_TIME_MS,
  // 401 — это ответ, а не сбой: повтор не поможет.
  retry: (failureCount, error) => !isUnauthorized(error) && failureCount < 1,
});

export function isUnauthorized(error: unknown): boolean {
  return (
    isApiError(error) &&
    (error.code === ERROR_CODES.UNAUTHORIZED ||
      error.code === ERROR_CODES.SESSION_EXPIRED ||
      error.status === HTTP_UNAUTHORIZED)
  );
}

/** Профиль текущей сессии (`GET /me`). */
export function useMe() {
  return useQuery(meQueryOptions);
}
