import type { LangOption, SegmentOption } from "@pm/ui";
import type { Locale } from "@pm/i18n";

/** Ключ localStorage с выбранным языком интерфейса. */
export const LOCALE_STORAGE_KEY = "pm-admin-locale";

/** Языки в переключателе. Названия даны на самом языке (автонимы) и не переводятся. */
export const LOCALE_OPTIONS: readonly LangOption<Locale>[] = [
  { value: "ru", label: "Ru", ariaLabel: "Русский" },
  { value: "uz", label: "Uz", ariaLabel: "Oʻzbekcha" },
  { value: "en", label: "En", ariaLabel: "English" },
];

/** Полные названия языков для настроек профиля (автонимы, не переводятся). */
export const LOCALE_NAMES: readonly SegmentOption<Locale>[] = [
  { value: "ru", label: "Русский" },
  { value: "uz", label: "Oʻzbekcha" },
  { value: "en", label: "English" },
];
