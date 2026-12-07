import type { Locale } from "@pm/i18n";
import type { Region } from "@/shared/api";

/** Название региона на языке интерфейса. */
export function regionName(region: Region, locale: Locale): string {
  switch (locale) {
    case "ru":
      return region.name_ru;
    case "uz":
      return region.name_uz;
    case "en":
      return region.name_en;
  }
}

/** Названия через запятую: «г. Ташкент, Самаркандская обл.». */
export function regionNames(regions: readonly Region[], locale: Locale): string {
  return regions.map((region) => regionName(region, locale)).join(", ");
}
