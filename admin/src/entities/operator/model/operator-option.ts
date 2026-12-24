import type { SelectOption } from "@pm/ui";
import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import { regionNames } from "@/entities/region";
import type { Operator } from "@/shared/api";
import { formatPhone } from "./phone";

/** Оператор в списке выбора: имя, регионы и пометка, что приглашение ещё не принято. */
export function operatorOption(operator: Operator, locale: Locale, t: TFunction): SelectOption {
  const regions = operator.all_regions
    ? t("staff.all_regions")
    : regionNames(operator.regions, locale);
  return {
    value: operator.id,
    label: operator.full_name,
    meta: operator.status === "invited" ? `${regions} · ${t("baskets.operator_invited")}` : regions,
    keywords: [operator.phone, formatPhone(operator.phone)],
  };
}
