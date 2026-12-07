import { createInstance, type TFunction } from "i18next";
import enShared from "../../../shared/i18n/src/locales/en.json" with { type: "json" };
import ruShared from "../../../shared/i18n/src/locales/ru.json" with { type: "json" };
import uzShared from "../../../shared/i18n/src/locales/uz.json" with { type: "json" };
import en from "../../src/shared/i18n/locales/en.json" with { type: "json" };
import ru from "../../src/shared/i18n/locales/ru.json" with { type: "json" };
import uz from "../../src/shared/i18n/locales/uz.json" with { type: "json" };

/** Те же словари, что у приложения (`src/shared/i18n/resources.ts`): общий + админки. */
const resources = {
  ru: { translation: { ...ruShared, ...ru } },
  uz: { translation: { ...uzShared, ...uz } },
  en: { translation: { ...enShared, ...en } },
};

export type TestLocale = keyof typeof resources;

/** Переводчик тестов: тексты берутся из словарей, а не набираются руками. */
export function createTranslator(locale: TestLocale): TFunction {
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
