import { resources as sharedResources, type Locale, type Messages } from "@pm/i18n";
import en from "./locales/en.json";
import ru from "./locales/ru.json";
import uz from "./locales/uz.json";
import type { SameKeys } from "./locale-parity";

/** Локальный словарь админки: ключи, которых нет в `@pm/i18n`. Мастер — ru.json. */
export type AdminMessages = typeof ru;

/** Все ключи интерфейса админки: общий словарь + локальный. */
export type AppMessages = Messages & AdminMessages;

/**
 * Паритет языков: ru, uz и en обязаны иметь ровно одинаковые ключи (и лишние, и недостающие).
 * Нарушение — ошибка компиляции здесь.
 */
export const ADMIN_LOCALES_PARITY: readonly [
  SameKeys<typeof ru, typeof uz>,
  SameKeys<typeof ru, typeof en>,
] = [true, true];

const adminResources = { ru, uz, en } satisfies Record<Locale, AdminMessages>;

export const appResources = {
  ru: { translation: { ...sharedResources.ru, ...adminResources.ru } },
  uz: { translation: { ...sharedResources.uz, ...adminResources.uz } },
  en: { translation: { ...sharedResources.en, ...adminResources.en } },
} satisfies Record<Locale, { translation: object }>;
