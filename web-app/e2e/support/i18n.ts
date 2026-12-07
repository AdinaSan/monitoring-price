import { createInstance, type TFunction } from "i18next";
import type { Locale } from "@pm/i18n";
import { en } from "../../src/shared/i18n/messages/en";
import { ru } from "../../src/shared/i18n/messages/ru";
import { uz } from "../../src/shared/i18n/messages/uz";
import enShared from "../../../shared/i18n/src/locales/en.json" with { type: "json" };
import ruShared from "../../../shared/i18n/src/locales/ru.json" with { type: "json" };
import uzShared from "../../../shared/i18n/src/locales/uz.json" with { type: "json" };

/**
 * Словари те же, что у приложения: общий `@pm/i18n` + строки приложения под ключом `app`
 * (как в `src/shared/i18n/resources.ts`). JSON подключается напрямую: загрузчик Playwright
 * не принимает импорт `@pm/i18n` без атрибута `type: "json"`.
 */
const resources = {
  ru: { translation: { ...ruShared, app: ru } },
  uz: { translation: { ...uzShared, app: uz } },
  en: { translation: { ...enShared, app: en } },
} satisfies Record<Locale, unknown>;

/**
 * Переводчик тестов: тексты не набираются руками и не расходятся со словарями
 * (в том числе новый узбекский алфавит).
 */
export function createTranslator(locale: Locale): TFunction {
  const instance = createInstance();
  void instance.init({
    resources,
    lng: locale,
    fallbackLng: "ru",
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance.t;
}
