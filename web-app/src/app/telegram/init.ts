import {
  detectTelegram,
  getTelegramLanguageCode,
  initTelegramSdk,
  mountTelegramComponents,
  setVerticalSwipes,
  signalTelegramReady,
} from "@/shared/lib/telegram";
import { env } from "@/shared/config/env";
import { setupMockTelegramEnv } from "./mock-env";
import { applyLightTelegramTheme } from "./theme";

export interface TelegramBoot {
  /** Приложение запущено внутри Telegram (или dev-мока). */
  inTelegram: boolean;
  /** Сырой `language_code` пользователя Telegram; сопоставление с языком интерфейса — `shared/i18n`. */
  languageCode: string | undefined;
}

/**
 * Запуск Telegram SDK: вне Telegram в dev-сборке подставляется мок окружения,
 * в prod вне Telegram приложение показывает состояние «Откройте через Telegram».
 */
export async function bootstrapTelegram(): Promise<TelegramBoot> {
  let inTelegram = await detectTelegram();
  if (!inTelegram && import.meta.env.DEV) {
    setupMockTelegramEnv(env.VITE_MOCK_TELEGRAM_LANGUAGE);
    inTelegram = true;
  }
  if (!inTelegram) return { inTelegram, languageCode: undefined };

  initTelegramSdk();
  await mountTelegramComponents();
  // Вертикальный свайп сворачивал бы Mini App вместо закрытия шторок (vaul), поэтому он выключен всегда.
  setVerticalSwipes(false);
  applyLightTelegramTheme();
  signalTelegramReady();
  return { inTelegram, languageCode: getTelegramLanguageCode() };
}
