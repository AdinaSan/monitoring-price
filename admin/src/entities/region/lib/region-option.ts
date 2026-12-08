import type { Locale } from "@pm/i18n";
import type { SelectOption } from "@pm/ui";
import type { Region } from "@/shared/api";
import { searchKeywords } from "@/shared/lib/search-keywords";
import { regionName } from "./region-name";

/** Пункт списка выбора региона: подпись на языке интерфейса, поиск — по названиям на RU/UZ/EN. */
export function regionSelectOption(region: Region, locale: Locale): SelectOption {
  return { value: region.id, label: regionName(region, locale), keywords: searchKeywords(region) };
}
