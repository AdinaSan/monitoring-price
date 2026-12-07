import type { Locale } from "@pm/i18n";
import type { City } from "@/shared/api";

/** Название города на языке интерфейса; пустое — русское. */
export function cityName(city: City, locale: Locale): string {
  const byLocale = { ru: city.name_ru, uz: city.name_uz, en: city.name_en }[locale];
  return byLocale && byLocale !== "" ? byLocale : city.name_ru;
}
