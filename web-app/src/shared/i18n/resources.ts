import { resources as sharedResources, type Locale } from "@pm/i18n";
import { en } from "./messages/en";
import { ru } from "./messages/ru";
import { uz } from "./messages/uz";

/** Ресурсы i18next: общий словарь + строки приложения (`app.*`). */
export const resources = {
  ru: { translation: { ...sharedResources.ru, app: ru } },
  uz: { translation: { ...sharedResources.uz, app: uz } },
  en: { translation: { ...sharedResources.en, app: en } },
} satisfies Record<Locale, unknown>;
