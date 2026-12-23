import { ApiError, NetworkError, type ErrorCode } from "@pm/api-client";
import type { AppApi, AppLanguage, AppOperator, AppSession } from "@/shared/api/app";

export const TEST_INIT_DATA = "query_id=test&auth_date=1&hash=abc";

export const TEST_OPERATOR: AppOperator = {
  id: "op-1",
  full_name: "Дилноза Юсупова",
  language: "uz",
  regions: [{ id: "r-1", name_ru: "Ташкент", name_uz: "Toşkent", name_en: "Tashkent" }],
};

export function sessionFor(token: string, operator: AppOperator = TEST_OPERATOR): AppSession {
  return { token, expires_at: "2027-01-01T00:00:00+05:00", operator };
}

export function apiError(
  status: number,
  code: ErrorCode,
  details: Record<string, unknown> | null = null,
): ApiError {
  return new ApiError({
    status,
    requestId: null,
    body: { code, message_ru: code, message_uz: code, message_en: code, details },
  });
}

export function networkError(): NetworkError {
  return new NetworkError({ cause: null, requestId: null });
}

export interface FakeApiCalls {
  logins: number;
  languages: AppLanguage[];
}

export interface FakeApiOptions {
  /** Ответ на каждый вход по порядку; последний повторяется. */
  logins: (() => AppSession | Error)[];
  /** Ошибка защищённых методов: вызывается с токеном запроса, `null` — запрос успешен. */
  guard?: (token: string | null) => Error | null;
  getToken: () => string | null;
}

/** Ручной фейк `AppApi` без моков модулей: считает вызовы и ходит по заданному сценарию. */
export function createFakeApi(options: FakeApiOptions): { api: AppApi; calls: FakeApiCalls } {
  const calls: FakeApiCalls = { logins: 0, languages: [] };
  const guard = () => {
    const failure = options.guard?.(options.getToken()) ?? null;
    if (failure) throw failure;
  };
  const api: AppApi = {
    loginWithTelegram: async () => {
      const index = Math.min(calls.logins, options.logins.length - 1);
      calls.logins += 1;
      await Promise.resolve();
      const result = options.logins[index]?.();
      if (result instanceof Error) throw result;
      if (!result) throw new Error("no login scenario");
      return result;
    },
    getMe: async () => {
      await Promise.resolve();
      guard();
      return TEST_OPERATOR;
    },
    updateLanguage: async (language) => {
      await Promise.resolve();
      guard();
      calls.languages.push(language);
    },
  };
  return { api, calls };
}
