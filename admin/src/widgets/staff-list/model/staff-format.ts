import { formatDate, type Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { regionNames } from "@/entities/region";
import type { OfficeUser } from "@/shared/api";

/** Регионы сотрудника: у суперадмина «Все регионы», у остальных — названия через запятую. */
export function staffRegions(user: OfficeUser, locale: Locale, t: TFunction): string {
  if (user.all_regions) return t("region.all");
  return user.regions.length > 0 ? regionNames(user.regions, locale) : "—";
}

/** Последний вход: дата и время или «Ещё не входил». */
export function lastLogin(user: OfficeUser, locale: Locale, t: TFunction): string {
  return user.last_login_at ? formatDate(user.last_login_at, locale, "dateTime") : t("staff.never");
}
