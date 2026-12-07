/** Язык системы: интерфейс поддерживает ровно эти три. */
export type Locale = "ru" | "uz" | "en";

export const LOCALES: readonly Locale[] = ["ru", "uz", "en"];

export const DEFAULT_LOCALE: Locale = "ru";

/** Строка → язык системы, если она ровно `ru` | `uz` | `en` (для сохранённых значений и `i18n.language`). */
export function parseLocale(value: string | null | undefined): Locale | null {
  return LOCALES.find((locale) => locale === value) ?? null;
}

/** Ключ выбранного языка в Telegram CloudStorage и localStorage. */
export const LOCALE_STORAGE_KEY = "pm.locale";

/**
 * Соответствие `language_code` Telegram (базовая часть IETF-тега, нижний регистр) языку интерфейса.
 *
 * - `uz`, `ru`, `en` — как есть.
 * - Остальные языки СНГ — русский: он остаётся общим рабочим языком операторов розницы в регионе.
 * - Любой другой код (в т.ч. `de`, `fr`, пустой) — русский, то есть `DEFAULT_LOCALE`.
 *
 * Если заказчик решит иначе (например, `kk`/`tg` → узбекский или английский), правится только эта таблица.
 */
export const TELEGRAM_LANGUAGE_TO_LOCALE: Readonly<Record<string, Locale>> = {
  uz: "uz",
  ru: "ru",
  en: "en",
  // Другие языки СНГ → русский.
  be: "ru",
  uk: "ru",
  kk: "ru",
  ky: "ru",
  tg: "ru",
  tk: "ru",
  az: "ru",
  hy: "ru",
  ka: "ru",
};

/** Разделитель языка и региона в IETF-теге: «en-US», «pt_BR». */
const LANGUAGE_TAG_SEPARATOR = /[-_]/;

/** Язык интерфейса по `language_code` Telegram; неизвестный или пустой код → русский. */
export function mapTelegramLanguage(languageCode: string | null | undefined): Locale {
  const base = languageCode?.toLowerCase().split(LANGUAGE_TAG_SEPARATOR)[0];
  return (base ? TELEGRAM_LANGUAGE_TO_LOCALE[base] : undefined) ?? DEFAULT_LOCALE;
}
