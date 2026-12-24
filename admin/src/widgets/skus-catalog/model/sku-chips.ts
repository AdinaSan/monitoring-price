import type { TFunction, ParseKeys } from "i18next";
import { ANY_SET } from "@/entities/catalog";
import type { FilterChip } from "@/shared/ui";
import { ANY, DEFAULT_SKU_SORT, type SkuFilterValues, type SkuSort } from "./use-sku-filters";

export const SORT_LABEL = {
  "name:asc": "catalog.sort_name_asc",
  "name:desc": "catalog.sort_name_desc",
  "code:asc": "catalog.sort_code_asc",
  "updated_at:desc": "catalog.sort_updated_at_desc",
} as const satisfies Record<SkuSort, ParseKeys>;

/** Выбранное в «Фильтрах» — метками. Поиск и категория видны сами, меток у них нет. */
export function skuChips(
  values: SkuFilterValues,
  update: (patch: Partial<SkuFilterValues>) => void,
  t: TFunction,
): FilterChip[] {
  const chips: FilterChip[] = [];
  const add = (id: string, label: string, patch: Partial<SkuFilterValues>) =>
    chips.push({ id, label, onRemove: () => update(patch) });

  if (values.set !== ANY_SET) {
    const label = values.set === "none" ? t("sku_sets.none") : t(`sku_sets.name_${values.set}`);
    add("set", label, { set: ANY_SET });
  }
  if (values.noEan) add("no_ean", t("catalog.only_no_ean"), { noEan: false });
  if (values.inBaskets) add("in_baskets", t("catalog.only_in_baskets"), { inBaskets: false });
  if (values.source !== ANY) {
    add("source", t(`catalog.source_${values.source}`), { source: ANY });
  }
  if (values.group !== ANY) add("group", t(`catalog.group_${values.group}`), { group: ANY });
  if (values.archive !== "active") {
    add("archive", t(`settings_common.archive_${values.archive}`), { archive: "active" });
  }
  if (values.sort !== DEFAULT_SKU_SORT) {
    const name = t(SORT_LABEL[values.sort]);
    add("sort", t("catalog.sort_chip", { name }), { sort: DEFAULT_SKU_SORT });
  }
  return chips;
}
