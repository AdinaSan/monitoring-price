import { DEFAULT_LOCALE, LOCALES, type Locale } from "@pm/i18n";
import { LOCALE_STORAGE_KEY } from "@/shared/config/locales";

/** Приводит произвольное значение к языку системы без утверждений типов. */
export function parseLocale(value: unknown): Locale | undefined {
  return LOCALES.find((locale) => locale === value);
}

function readStoredLocale(): Locale | undefined {
  try {
    return parseLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return undefined; // хранилище недоступно (приватный режим, запрет cookies)
  }
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // без хранилища язык просто не запомнится
  }
}

function detectBrowserLocale(): Locale | undefined {
  const languages = navigator.languages.length > 0 ? navigator.languages : [navigator.language];
  for (const language of languages) {
    const locale = parseLocale(language.toLowerCase().split("-")[0]);
    if (locale) return locale;
  }
  return undefined;
}

/** Сохранённый выбор → язык браузера → русский. */
export function resolveInitialLocale(): Locale {
  return readStoredLocale() ?? detectBrowserLocale() ?? DEFAULT_LOCALE;
}
