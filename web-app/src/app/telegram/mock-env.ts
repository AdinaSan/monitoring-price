import { emitEvent, mockTelegramEnv } from "@telegram-apps/sdk-react";
import { z } from "zod";
import type { Locale } from "@pm/i18n";

/** Версия Bot API, которую «изображает» мок: достаточно для viewport, safe area, swipe behavior. */
const MOCK_BOT_API_VERSION = "8.0";
const MOCK_PLATFORM = "android";
/** Фиктивный пользователь и подпись: backend их не примет — это только dev вне Telegram. */
const MOCK_USER_ID = 1;
const MOCK_AUTH_DATE_MS = 1000;
const MOCK_HASH = "mock-hash";
const NO_INSETS = { left: 0, top: 0, right: 0, bottom: 0 };

/** Параметры `web_app_invoke_custom_method`; для `getStorageValues` внутри `params` лежат `keys`. */
const customMethodSchema = z.object({
  req_id: z.string(),
  method: z.string(),
  params: z
    .object({ keys: z.array(z.string()) })
    .partial()
    .optional(),
});

/**
 * Ответ мока на `web_app_invoke_custom_method` (CloudStorage): чтение возвращает пустые значения,
 * запись «успешна» и ничего не хранит. Без ответа запрос ждал бы таймаут при каждом запуске в dev.
 */
function answerCustomMethod(rawParams: unknown): void {
  const call = customMethodSchema.safeParse(rawParams);
  if (!call.success) return;
  const { req_id, method, params } = call.data;
  const keys = params?.keys ?? [];
  const result =
    method === "getStorageValues" ? Object.fromEntries(keys.map((key) => [key, ""])) : true;
  emitEvent("custom_method_invoked", { req_id, result });
}

function buildMockInitData(language: Locale): URLSearchParams {
  const user = {
    id: MOCK_USER_ID,
    first_name: "Dev",
    last_name: "Operator",
    username: "dev_operator",
    language_code: language,
  };
  return new URLSearchParams([
    ["user", JSON.stringify(user)],
    ["auth_date", String(Math.floor(Date.now() / MOCK_AUTH_DATE_MS))],
    ["query_id", "mock-query"],
    ["hash", MOCK_HASH],
    ["signature", MOCK_HASH],
  ]);
}

/**
 * Имитирует окружение Telegram в обычном браузере (только dev-сборка).
 * Отвечает на запросы SDK (viewport, safe area, тема), остальные вызовы игнорирует.
 */
export function setupMockTelegramEnv(language: Locale): void {
  mockTelegramEnv({
    launchParams: {
      tgWebAppThemeParams: {},
      tgWebAppData: buildMockInitData(language),
      tgWebAppVersion: MOCK_BOT_API_VERSION,
      tgWebAppPlatform: MOCK_PLATFORM,
    },
    onEvent([method, params]) {
      if (method === "web_app_invoke_custom_method") {
        answerCustomMethod(params);
      } else if (method === "web_app_request_theme") {
        emitEvent("theme_changed", { theme_params: {} });
      } else if (method === "web_app_request_viewport") {
        emitEvent("viewport_changed", {
          height: window.innerHeight,
          width: window.innerWidth,
          is_expanded: true,
          is_state_stable: true,
        });
      } else if (method === "web_app_request_safe_area") {
        emitEvent("safe_area_changed", NO_INSETS);
      } else if (method === "web_app_request_content_safe_area") {
        emitEvent("content_safe_area_changed", NO_INSETS);
      }
    },
  });
}
