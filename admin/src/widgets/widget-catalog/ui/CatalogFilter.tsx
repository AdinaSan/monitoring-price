import { ResponsiveSelect, Segment, useIsMobile } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { CATALOG_FILTERS, type CatalogFilter as Filter } from "@/entities/widget";
import type { WidgetCatalogItem } from "@/shared/api";

interface CatalogFilterProps {
  items: readonly WidgetCatalogItem[];
  value: Filter;
  onChange: (value: Filter) => void;
}

/**
 * Разделы каталога со счётчиками (макет Widgets): на десктопе — сегменты, на телефоне — выбор шторкой
 * (шесть сегментов на 360 px не помещаются в строку).
 */
export function CatalogFilter({ items, value, onChange }: CatalogFilterProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const count = (filter: Filter) =>
    filter === "all" ? items.length : items.filter((item) => item.category === filter).length;
  const options = CATALOG_FILTERS.map((filter) => ({
    value: filter,
    label: t(`widgets.category.${filter}`),
    count: count(filter),
  }));
  const pick = (next: string) => {
    const found = CATALOG_FILTERS.find((filter): filter is Filter => filter === next);
    if (found) onChange(found);
  };

  if (isMobile) {
    return (
      <ResponsiveSelect
        title={t("widgets.categories_label")}
        placeholder={t("widgets.category.all")}
        options={options.map((option) => ({
          value: option.value,
          label: `${option.label} · ${String(option.count)}`,
        }))}
        value={value}
        onValueChange={pick}
        className="w-full"
      />
    );
  }
  return (
    <Segment<Filter>
      aria-label={t("widgets.categories_label")}
      options={options}
      value={value}
      onValueChange={onChange}
      className="self-start"
    />
  );
}
