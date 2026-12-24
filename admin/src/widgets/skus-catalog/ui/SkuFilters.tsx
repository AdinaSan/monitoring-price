import { ChoiceCheckbox, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { parseSetFilter, setFilterOptions } from "@/entities/catalog";
import { PRODUCT_GROUPS, SKU_SOURCES, type ArchiveFilter } from "@/shared/api";
import { FilterBar, SearchField } from "@/shared/ui";
import { skuChips, SORT_LABEL } from "../model/sku-chips";
import { ANY, SKU_SORTS, type SkuFilterValues } from "../model/use-sku-filters";
import { CategoryFilter } from "./CategoryFilter";

const ARCHIVE_VALUES: readonly ArchiveFilter[] = ["active", "archived", "all"];

interface SkuFiltersProps {
  values: SkuFilterValues;
  onChange: (patch: Partial<SkuFilterValues>) => void;
  onReset: () => void;
}

/** На виду — поиск и категория; набор, штрихкод, корзины, источник, группа PI, архив и порядок — в «Фильтрах». */
export function SkuFilters({ values, onChange, onReset }: SkuFiltersProps) {
  const { t } = useTranslation();
  const sourceOptions: SelectOption[] = [
    { value: ANY, label: t("catalog.source_any") },
    ...SKU_SOURCES.map((source) => ({ value: source, label: t(`catalog.source_${source}`) })),
  ];
  const groupOptions: SelectOption[] = [
    { value: ANY, label: t("catalog.group_any") },
    ...PRODUCT_GROUPS.map((group) => ({ value: group, label: t(`catalog.group_${group}`) })),
  ];

  return (
    <FilterBar
      chips={skuChips(values, onChange, t)}
      onReset={onReset}
      filters={
        <>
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
            onValueChange={(next) =>
              onChange({ source: SKU_SOURCES.find((s) => s === next) ?? ANY })
            }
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
            options={ARCHIVE_VALUES.map((value) => ({
              value,
              label: t(`settings_common.archive_${value}`),
            }))}
            value={values.archive}
            onValueChange={(next) => {
              const archive = ARCHIVE_VALUES.find((item) => item === next);
              if (archive) onChange({ archive });
            }}
          />
          <ResponsiveSelect
            title={t("catalog.filter_sort")}
            placeholder={t("catalog.sort_name_asc")}
            options={SKU_SORTS.map((sort) => ({ value: sort, label: t(SORT_LABEL[sort]) }))}
            value={values.sort}
            onValueChange={(next) => {
              const sort = SKU_SORTS.find((item) => item === next);
              if (sort) onChange({ sort });
            }}
          />
          <div className="flex flex-col">
            <ChoiceCheckbox
              label={t("catalog.only_no_ean")}
              checked={values.noEan}
              onCheckedChange={(checked) => onChange({ noEan: checked === true })}
            />
            <ChoiceCheckbox
              label={t("catalog.only_in_baskets")}
              checked={values.inBaskets}
              onCheckedChange={(checked) => onChange({ inBaskets: checked === true })}
            />
          </div>
        </>
      }
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_16rem]">
        <SearchField
          value={values.q}
          onChange={(q) => onChange({ q })}
          label={t("catalog.search_label")}
          placeholder={t("catalog.search_placeholder")}
        />
        <CategoryFilter
          value={values.categoryId}
          onChange={(categoryId) => onChange({ categoryId })}
        />
      </div>
    </FilterBar>
  );
}
