import type { SelectOption } from "@pm/ui";
import type { TFunction } from "i18next";
import { SKU_SETS, type SkuSet, type SkuSetFilter } from "@/shared/api";

/** «Любой набор» в фильтре. */
export const ANY_SET = "any";
export type SkuSetFilterValue = SkuSetFilter | typeof ANY_SET;

const FILTER_VALUES: readonly SkuSetFilterValue[] = [ANY_SET, ...SKU_SETS, "none"];

export function setOptions(t: TFunction): SelectOption<SkuSet>[] {
  return SKU_SETS.map((set) => ({ value: set, label: t(`sku_sets.name_${set}`) }));
}

/** Фильтр «Набор»: любой, каждый из наборов, «Без набора». */
export function setFilterOptions(t: TFunction): SelectOption[] {
  return [
    { value: ANY_SET, label: t("sku_sets.any") },
    ...setOptions(t),
    { value: "none", label: t("sku_sets.none") },
  ];
}

export function parseSetFilter(value: string): SkuSetFilterValue {
  return FILTER_VALUES.find((item) => item === value) ?? ANY_SET;
}
