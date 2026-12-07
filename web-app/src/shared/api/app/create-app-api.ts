import { createApiClient } from "@pm/api-client";
import { env } from "@/shared/config/env";
import { createClientAppApi, type AppApi } from "./app-api";

export interface CreateAppApiOptions {
  /** Текущий токен сессии (из памяти); без него заголовок Authorization не ставится. */
  getToken: () => string | null;
  /** Тихий повторный вход на 401 защищённого метода; `true` — запрос повторится один раз. */
  refreshAuth: () => Promise<boolean>;
}

/**
 * Выбор реализации API. Мок подключается динамическим импортом под `import.meta.env.DEV`:
 * в production-сборке условие вычисляется в `false`, и код мока вместе с фикстурами выкидывается.
 */
export async function createAppApi(options: CreateAppApiOptions): Promise<AppApi> {
  if (import.meta.env.DEV && env.VITE_API_MOCK) {
    const { createMockAppApi } = await import("./mock/mock-app-api");
    return createMockAppApi({
      scenario: env.VITE_API_MOCK_SCENARIO,
      expireAfter: env.VITE_API_MOCK_EXPIRE_AFTER,
      latencyMs: env.VITE_API_MOCK_LATENCY_MS,
      getToken: options.getToken,
      refreshAuth: options.refreshAuth,
    });
  }
  const common = {
    baseUrl: env.VITE_API_BASE_URL,
    auth: { getToken: options.getToken },
    timeoutMs: env.VITE_API_TIMEOUT_MS,
  };
  return createClientAppApi({
    login: createApiClient(common),
    secured: createApiClient({ ...common, refreshAuth: options.refreshAuth }),
  });
}
