import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAllCategories } from "@/entities/catalog";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { QueryErrorState, RowsSkeleton, SearchField } from "@/shared/ui";
import type { ChosenSku } from "../model/goods";
import { SkuCategoryGroup } from "./SkuCategoryGroup";
import { SkuSearchResults } from "./SkuSearchResults";

const SEARCH_DEBOUNCE_MS = 300;

interface SkuPickerProps {
  value: readonly ChosenSku[];
  onChange: (value: readonly ChosenSku[]) => void;
}

/** Справочник SKU по категориям с поиском: загружается только то, что раскрыли или нашли. */
export function SkuPicker({ value, onChange }: SkuPickerProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const categories = useAllCategories();
  const filled = (categories.data ?? []).filter((category) => category.sku_count > 0);

  return (
    <div className="flex flex-col gap-3">
      <SearchField
        value={search}
        onChange={setSearch}
        label={t("basket_wizard.sku_search_label")}
        placeholder={t("basket_wizard.sku_search")}
      />
      <p className="text-label text-text-secondary tnum" aria-live="polite">
        {t("basket_wizard.sku_chosen", { count: value.length })}
      </p>
      {categories.isPending ? <RowsSkeleton size="row" /> : null}
      {categories.error ? (
        <QueryErrorState error={categories.error} onRetry={() => void categories.refetch()} />
      ) : null}
      {categories.data ? (
        <div className="overflow-hidden rounded-card border border-border">
          {query !== "" ? (
            <SkuSearchResults
              key={query}
              query={query}
              categories={categories.data}
              value={value}
              onChange={onChange}
            />
          ) : filled.length === 0 ? (
            <p className="p-6 text-center text-body text-text-secondary">
              {t("basket_wizard.catalog_empty")}
            </p>
          ) : (
            filled.map((category) => (
              <SkuCategoryGroup
                key={category.id}
                category={category}
                value={value}
                onChange={onChange}
              />
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
