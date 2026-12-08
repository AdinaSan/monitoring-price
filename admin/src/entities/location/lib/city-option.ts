import type { Locale } from "@pm/i18n";
import type { SelectOption } from "@pm/ui";
import type { City } from "@/shared/api";
import { searchKeywords } from "@/shared/lib/search-keywords";
import { cityName } from "./city-name";

/** Пункт списка выбора города: подпись на языке интерфейса, поиск — по названиям на RU/UZ/EN. */
export function citySelectOption(city: City, locale: Locale): SelectOption {
  return { value: city.id, label: cityName(city, locale), keywords: searchKeywords(city) };
}
