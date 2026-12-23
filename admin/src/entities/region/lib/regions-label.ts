import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import type { Region } from "@/shared/api";
import { regionName } from "./region-name";

/** Сколько регионов показываем по именам, остальные — «+N». */
const NAMED_REGIONS = 2;

/** Регионы одной строкой: «Все регионы», «г. Ташкент, Самаркандская обл.», «…, …  +3». */
export function regionsLabel(
  person: { regions: readonly Region[]; all_regions: boolean },
  t: TFunction,
  locale: Locale,
): string {
  if (person.all_regions) return t("staff.all_regions");
  const names = person.regions.map((region) => regionName(region, locale));
  const shown = names.slice(0, NAMED_REGIONS).join(", ");
  return names.length > NAMED_REGIONS ? `${shown} +${names.length - NAMED_REGIONS}` : shown;
}
