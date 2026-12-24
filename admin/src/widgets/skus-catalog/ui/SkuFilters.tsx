import { ResponsiveSelect, Segment, type SegmentOption, type SelectOption } from "@pm/ui";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { parseSetFilter, setFilterOptions } from "@/entities/catalog";
import { PRODUCT_GROUPS, SKU_SOURCES, type ArchiveFilter } from "@/shared/api";
import { SearchField } from "@/shared/ui";
import { ANY, SKU_SORTS, type SkuFilterValues, type SkuSort } from "../model/use-sku-filters";

type QuickView = "all" | "no_ean" | "manual" | "in_baskets";
const SORT_LABEL = {
  "name:asc": "catalog.sort_name_asc",
  "name:desc": "catalog.sort_name_desc",
  "code:asc": "catalog.sort_code_asc",
  "updated_at:desc": "catalog.sort_updated_at_desc",
} as const satisfies Record<SkuSort, ParseKeys>;
const ARCHIVE_VALUES: readonly ArchiveFilter[] = ["active", "archived", "all"];

interface SkuFiltersProps {
  values: SkuFilterValues;
  onChange: (patch: Partial<SkuFilterValues>) => void;
}

function quickView(values: SkuFilterValues): QuickView {
  if (values.noEan) return "no_ean";
  if (values.inBaskets) return "in_baskets";
  return values.source === "manual" ? "manual" : "all";
}

function isQuickView(value: string): value is QuickView {
  return value === "all" || value === "no_ean" || value === "manual" || value === "in_baskets";
}

function isSort(value: string): value is SkuSort {
  return SKU_SORTS.some((sort) => sort === value);
}

function isArchive(value: string): value is ArchiveFilter {
  return ARCHIVE_VALUES.some((item) => item === value);
}

/** Поиск, быстрые вкладки (все / без штрихкода / ручные), набор, источник, группа PI, архив и сортировка (Settings, каталог). */
export function SkuFilters({ values, onChange }: SkuFiltersProps) {
  const { t } = useTranslation();
  const views: SegmentOption<QuickView>[] = [
    { value: "all", label: t("catalog.view_all") },
    { value: "no_ean", label: t("catalog.view_no_ean") },
    { value: "manual", label: t("catalog.view_manual") },
    { value: "in_baskets", label: t("catalog.view_in_baskets") },
  ];
  const sourceOptions: SelectOption[] = [
    { value: ANY, label: t("catalog.source_any") },
    ...SKU_SOURCES.map((source) => ({ value: source, label: t(`catalog.source_${source}`) })),
  ];
  const groupOptions: SelectOption[] = [
    { value: ANY, label: t("catalog.group_any") },
    ...PRODUCT_GROUPS.map((group) => ({ value: group, label: t(`catalog.group_${group}`) })),
  ];
  const archiveOptions: SelectOption[] = ARCHIVE_VALUES.map((value) => ({
    value,
    label: t(`settings_common.archive_${value}`),
  }));
  const sortOptions: SelectOption[] = SKU_SORTS.map((sort) => ({
    value: sort,
    label: t(SORT_LABEL[sort]),
  }));

  const pickView = (view: QuickView) =>
    onChange({
      noEan: view === "no_ean",
      inBaskets: view === "in_baskets",
      source: view === "manual" ? "manual" : values.source === "manual" ? ANY : values.source,
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto]">
        <SearchField
          value={values.q}
          onChange={(q) => onChange({ q })}
          label={t("catalog.search_label")}
          placeholder={t("catalog.search_placeholder")}
        />
        <Segment
          aria-label={t("catalog.view_label")}
          options={views}
          value={quickView(values)}
          onValueChange={(next) => isQuickView(next) && pickView(next)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <ResponsiveSelect
          title={t("sku_sets.label")}
          placeholder={t("sku_sets.any")}
          options={setFilterOptions(t)}
          value={values.set}
          onValueChange={(next) => onChange({ set: parseSetFilter(next) })}
        />
        <ResponsiveSelect
          title={t("catalog.filter_source")}
          placeholder={t("catalog.source_any")}
          options={sourceOptions}
          value={values.source}
          onValueChange={(next) => onChange({ source: SKU_SOURCES.find((s) => s === next) ?? ANY })}
        />
        <ResponsiveSelect
          title={t("catalog.filter_group")}
          placeholder={t("catalog.group_any")}
          options={groupOptions}
          value={values.group}
          onValueChange={(next) =>
            onChange({ group: PRODUCT_GROUPS.find((g) => g === next) ?? ANY })
          }
        />
        <ResponsiveSelect
          title={t("catalog.filter_archive")}
          placeholder={t("settings_common.archive_active")}
          options={archiveOptions}
          value={values.archive}
          onValueChange={(next) => isArchive(next) && onChange({ archive: next })}
        />
        <ResponsiveSelect
          title={t("catalog.filter_sort")}
          placeholder={t("catalog.sort_name_asc")}
          options={sortOptions}
          value={values.sort}
          onValueChange={(next) => isSort(next) && onChange({ sort: next })}
        />
      </div>
    </div>
  );
}
