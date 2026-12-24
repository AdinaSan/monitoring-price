import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { categoryName, useCategories } from "@/entities/catalog";
import { useLocale } from "@/shared/i18n";
import { searchKeywords } from "@/shared/lib/search-keywords";
import { ANY } from "../model/use-sku-filters";

const CATEGORIES_PAGE_SIZE = 100;

interface CategoryFilterProps {
  value: string;
  onChange: (categoryId: string) => void;
}

/** Выбор категории с числом SKU и поиском по названию. */
export function CategoryFilter({ value, onChange }: CategoryFilterProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { data } = useCategories({ archive: "active", page_size: CATEGORIES_PAGE_SIZE });
  const options: SelectOption[] = [
    { value: ANY, label: t("catalog.all_categories") },
    ...(data?.items ?? []).map((item) => ({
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
