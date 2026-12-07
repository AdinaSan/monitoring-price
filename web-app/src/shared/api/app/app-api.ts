import { UnexpectedResponseError, type ApiClient } from "@pm/api-client";
import type { AppLanguage, AppOperator, AppSession } from "./types";

/** Методы API Mini App, которые нужны входу и профилю. Реализации: HTTP-клиент и dev-мок. */
export interface AppApi {
  /** `POST /app/auth/telegram`: вход по сырой строке initData. */
  loginWithTelegram(initData: string): Promise<AppSession>;
  /** `GET /app/me`. */
  getMe(): Promise<AppOperator>;
  /** `PUT /app/me/language`: сохранить язык оператора (204). */
  updateLanguage(language: AppLanguage): Promise<void>;
}

export interface AppApiClients {
  /** Клиент входа: без `refreshAuth` (иначе вход ждал бы сам себя). */
  login: ApiClient;
  /** Клиент защищённых методов: на 401 тихо входит заново и повторяет запрос один раз. */
  secured: ApiClient;
}

/** Тело успешного ответа; пустое тело там, где контракт его обещает, — ошибка сервера. */
function requireData<T>(result: { data?: T }): T {
  if (result.data === undefined) {
    throw new UnexpectedResponseError({ status: 200, statusText: "Empty body", requestId: null });
  }
  return result.data;
}

export function createClientAppApi({ login, secured }: AppApiClients): AppApi {
  return {
    loginWithTelegram: async (initData) =>
      requireData(await login.POST("/api/v1/app/auth/telegram", { body: { init_data: initData } })),
    getMe: async () => requireData(await secured.GET("/api/v1/app/me")),
    updateLanguage: async (language) => {
      await secured.PUT("/api/v1/app/me/language", { body: { language } });
    },
  };
}
