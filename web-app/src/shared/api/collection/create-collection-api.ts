import { createApiClient } from "@pm/api-client";
import { env } from "@/shared/config/env";
import type { CollectionApi } from "./collection-api";
import { createHttpCollectionApi } from "./http-collection-api";
import { createHttpScanApi } from "./http-scan-api";

export interface CreateCollectionApiOptions {
  getToken: () => string | null;
  refreshAuth: () => Promise<boolean>;
}

/**
 * Выбор реализации API сбора. Мок подключается динамическим импортом под `import.meta.env.DEV`:
 * в production условие вычисляется в `false`, и мок вместе с фикстурами выкидывается из сборки.
 */
export async function createCollectionApi(
  options: CreateCollectionApiOptions,
): Promise<CollectionApi> {
  if (import.meta.env.DEV && env.VITE_API_MOCK) {
    const { createMockCollectionApi } = await import("./mock/mock-collection-api");
    return createMockCollectionApi({
      scenario: env.VITE_API_MOCK_COLLECTION_SCENARIO,
      latencyMs: env.VITE_API_MOCK_LATENCY_MS,
    });
  }
  const client = createApiClient({
    baseUrl: env.VITE_API_BASE_URL,
    auth: { getToken: options.getToken },
    refreshAuth: options.refreshAuth,
    timeoutMs: env.VITE_API_TIMEOUT_MS,
  });
  return {
    ...createHttpCollectionApi(client),
    // Сканер — на `fetch`, пока его эндпоинтов нет в сгенерированном клиенте (`docs/scan-contract.md`).
    ...createHttpScanApi({
      baseUrl: env.VITE_API_BASE_URL,
      getToken: options.getToken,
      refreshAuth: options.refreshAuth,
      timeoutMs: env.VITE_API_TIMEOUT_MS,
    }),
  };
}
