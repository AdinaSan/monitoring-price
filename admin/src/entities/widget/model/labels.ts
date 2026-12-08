import type { Locale } from "@pm/i18n";
import type { WidgetCategoryRef } from "@/shared/api";

interface LocalizedNames {
  name_ru: string;
  name_uz: string | null;
  name_en: string | null;
}

/** Название на языке интерфейса; перевода нет — русское. */
export function localizedName(names: LocalizedNames, locale: Locale): string {
  const value = locale === "uz" ? names.name_uz : locale === "en" ? names.name_en : names.name_ru;
  return value ?? names.name_ru;
}

export function categoryLabel(
  category: WidgetCategoryRef | null,
  locale: Locale,
  fallback: string,
): string {
  return category ? localizedName(category, locale) : fallback;
}
