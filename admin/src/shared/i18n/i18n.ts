import { DEFAULT_LOCALE } from "@pm/i18n";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { resolveInitialLocale } from "./locale-storage";
import { appResources } from "./resources";

export const i18n = i18next.createInstance();

/** Язык документа и заголовок вкладки следуют за языком интерфейса. */
function syncDocument(language: string): void {
  document.documentElement.lang = language;
  document.title = i18n.t("app.title");
}

void i18n.use(initReactI18next).init({
  resources: appResources,
  lng: resolveInitialLocale(),
  fallbackLng: DEFAULT_LOCALE,
  interpolation: { escapeValue: false },
  initAsync: false,
});

i18n.on("languageChanged", syncDocument);
syncDocument(i18n.language);
