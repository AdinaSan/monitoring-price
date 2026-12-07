import { mapTelegramLanguage, type Locale } from "@pm/i18n";
import { readStoredLocale } from "./locale-storage";

export interface LocaleSources {
  /** `language_code` пользователя Telegram. */
  telegramLanguageCode: string | undefined;
  /**
   * Язык из профиля на сервере (WA-1.02, следующая волна). Станет источником истины: когда вход по initData
   * заработает, вызывающий код передаёт сюда `profile.language` и он перекрывает локально сохранённый выбор.
   */
  profileLocale?: Locale | null;
}

/**
 * Язык при запуске. Приоритет: профиль на сервере → сохранённый выбор (CloudStorage → localStorage)
 * → `language_code` Telegram → русский.
 */
export async function resolveInitialLocale(sources: LocaleSources): Promise<Locale> {
  if (sources.profileLocale) return sources.profileLocale;
  const stored = await readStoredLocale();
  return stored ?? mapTelegramLanguage(sources.telegramLanguageCode);
}
