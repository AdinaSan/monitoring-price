import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useBaskets } from "@/entities/basket";
import { categoryName, useCategoriesByIds } from "@/entities/catalog";
import { useChainsByIds } from "@/entities/location";
import { regionName, useRegions } from "@/entities/region";
import { useLocale } from "@/shared/i18n";

/** Сколько корзин запрашиваем для подписей: их единицы, одна страница API. */
const BASKETS_PAGE = 100;

/** Подписи строк индексов: API отдаёт id сетей, корзин, категорий и регионов, а экран показывает названия. */
export interface IndexLabels {
  chain: (id: string | null) => string;
  /** Известно ли название сети: только тогда по нему можно искать в «Конкурентах». */
  hasChain: (id: string | null) => boolean;
  basket: (id: string) => string;
  /** Короткий код корзины: «KVI». */
  basketCode: (id: string) => string;
  category: (id: string | null) => string;
  region: (id: string | null) => string;
  km: (number: number | null) => string;
}

const unique = (ids: readonly (string | null)[]) =>
  [...new Set(ids.filter((id): id is string => id !== null))].sort();

export function useIndexLabels(
  chainIds: readonly (string | null)[],
  categoryIds: readonly (string | null)[] = [],
): IndexLabels {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const chainKey = unique(chainIds).join(",");
  const categoryKey = unique(categoryIds).join(",");
  const chains = useChainsByIds(useMemo(() => (chainKey ? chainKey.split(",") : []), [chainKey]));
  const categories = useCategoriesByIds(
    useMemo(() => (categoryKey ? categoryKey.split(",") : []), [categoryKey]),
  );
  const baskets = useBaskets({ page: 1, page_size: BASKETS_PAGE, archive: "all" });
  const regions = useRegions();

  return useMemo(() => {
    const chainNames = new Map(chains.map((chain) => [chain.id, chain.name]));
    const categoryNames = new Map(categories.map((item) => [item.id, categoryName(item, locale)]));
    const basketNames = new Map((baskets.data?.items ?? []).map((item) => [item.id, item.name]));
    const basketCodes = new Map((baskets.data?.items ?? []).map((item) => [item.id, item.code]));
    const regionNames = new Map(
      (regions.data ?? []).map((region) => [region.id, regionName(region, locale)]),
    );
    const unknown = t("indexes.unknown");
    return {
      chain: (id) => (id === null ? unknown : (chainNames.get(id) ?? unknown)),
      hasChain: (id) => id !== null && chainNames.has(id),
      basket: (id) => basketNames.get(id) ?? unknown,
      basketCode: (id) => basketCodes.get(id) ?? unknown,
      category: (id) =>
        id === null ? t("indexes.no_category") : (categoryNames.get(id) ?? unknown),
      region: (id) => (id === null ? t("header.all_regions") : (regionNames.get(id) ?? unknown)),
      km: (number) => (number === null ? t("indexes.no_km") : t("indexes.km_label", { number })),
    };
  }, [chains, categories, baskets.data, regions.data, locale, t]);
}
