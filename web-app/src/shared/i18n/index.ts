import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { DEFAULT_LOCALE, parseLocale, type Locale } from "@pm/i18n";
import { persistLocale } from "./locale-storage";
import { resources } from "./resources";

export { resolveInitialLocale, type LocaleSources } from "./resolve-locale";

/** Язык документа для скринридеров, переносов и системной клавиатуры. */
function applyDocumentLanguage(language: string): void {
  document.documentElement.lang = parseLocale(language) ?? DEFAULT_LOCALE;
}

/** Инициализирует i18next и возвращает готовый экземпляр. Вызывается один раз при старте. */
export async function initI18n(locale: Locale) {
  i18next.on("languageChanged", applyDocumentLanguage);
  await i18next.use(initReactI18next).init({
    resources,
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    interpolation: { escapeValue: false },
  });
  applyDocumentLanguage(locale);
  return i18next;
}

/** Переключает язык интерфейса и запоминает выбор. `<html lang>` и форматы обновляются по событию i18next. */
export async function changeLocale(locale: Locale): Promise<void> {
  await i18next.changeLanguage(locale);
  await persistLocale(locale);
}
