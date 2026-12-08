import { cn, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { categoryName, useCategories } from "@/entities/catalog";
import { useLocale } from "@/shared/i18n";
import { ANY } from "../model/use-sku-filters";
import { searchKeywords } from "@/shared/lib/search-keywords";

const CATEGORIES_PAGE_SIZE = 100;

interface CategoryFilterProps {
  value: string;
  onChange: (categoryId: string) => void;
  /** `list` — боковой список (десктоп); `select` — выпадающий выбор / шторка (телефон). */
  variant: "list" | "select";
}

/** Фильтр по категории с числом SKU: на десктопе — список слева, на телефоне — селект-шторка. */
export function CategoryFilter({ value, onChange, variant }: CategoryFilterProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { data } = useCategories({ archive: "active", page_size: CATEGORIES_PAGE_SIZE });
  const items = data?.items ?? [];
  const total = items.reduce((sum, item) => sum + item.sku_count, 0);

  if (variant === "select") {
    const options: SelectOption[] = [
      { value: ANY, label: t("catalog.all_categories") },
      ...items.map((item) => ({
        value: item.id,
        label: `${categoryName(item, locale)} · ${item.sku_count}`,
        keywords: searchKeywords(item),
      })),
    ];
    return (
      <ResponsiveSelect
        title={t("catalog.filter_category")}
        searchable
        placeholder={t("catalog.all_categories")}
        options={options}
        value={value}
        onValueChange={onChange}
      />
    );
  }

  const rows = [
    { id: ANY, label: t("catalog.all_categories"), count: total },
    ...items.map((item) => ({
      id: item.id,
      label: categoryName(item, locale),
      count: item.sku_count,
    })),
  ];
  return (
    <nav aria-label={t("catalog.filter_category")} className="flex flex-col gap-1">
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          aria-pressed={value === row.id}
          onClick={() => onChange(row.id)}
          className={cn(
            "flex min-h-tap items-center justify-between gap-2 rounded-field px-3 text-left text-body focus-visible:focus-ring",
            value === row.id ? "bg-surface-1 text-body-strong text-ink" : "hover:bg-surface-2",
          )}
        >
          <span className="min-w-0 break-words">{row.label}</span>
          <span className="text-label text-text-secondary tnum">{row.count}</span>
        </button>
      ))}
    </nav>
  );
}
