import type { Locale } from "@pm/i18n";
import type { Store } from "@/shared/api";

/** Поля названий места в `Store`, `OurStore` и их карточках (регион и город на трёх языках). */
export type PlaceNames = Pick<
  Store,
  | "city_name_ru"
  | "city_name_uz"
  | "city_name_en"
  | "region_name_ru"
  | "region_name_uz"
  | "region_name_en"
>;

const CITY_FIELD = { ru: "city_name_ru", uz: "city_name_uz", en: "city_name_en" } as const;
const REGION_FIELD = { ru: "region_name_ru", uz: "region_name_uz", en: "region_name_en" } as const;

/** Город маркета или магазина на языке интерфейса; пустое — русское. */
export function placeCity(place: PlaceNames, locale: Locale): string {
  return place[CITY_FIELD[locale]] || place.city_name_ru;
}

/** Регион маркета или магазина на языке интерфейса; пустое — русское. */
export function placeRegion(place: PlaceNames, locale: Locale): string {
  return place[REGION_FIELD[locale]] || place.region_name_ru;
}
