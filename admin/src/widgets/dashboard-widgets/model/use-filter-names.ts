import { useBaskets } from "@/entities/basket";
import { useChainsByIds } from "@/entities/location";
import { useRegions } from "@/entities/region";
import { localizedName, useWidgetData, type FilterNames } from "@/entities/widget";
import { LOOKUP_PAGE_SIZE } from "@/features/configure-widget";
import type { WidgetFilters } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

/** Названия региона, сети, корзины и категории, выбранных в виджете. */
export function useFilterNames(filters: WidgetFilters): FilterNames {
  const { locale } = useLocale();
  const regions = useRegions();
  const baskets = useBaskets({ page: 1, page_size: LOOKUP_PAGE_SIZE });
  const chains = useChainsByIds(filters.chain_id ? [filters.chain_id] : []);
  const categories = useWidgetData("category_prices", {}, filters.category_id !== undefined).data;
  const region = regions.data?.find((item) => item.id === filters.region_id);
  const category =
    categories?.type === "category_prices"
      ? categories.categories.find((item) => item.category?.id === filters.category_id)?.category
      : undefined;
  return {
    region: region ? localizedName(region, locale) : undefined,
    chain: chains.find((item) => item.id === filters.chain_id)?.name,
    basket: baskets.data?.items.find((item) => item.id === filters.basket_id)?.name,
    category: category ? localizedName(category, locale) : undefined,
  };
}
