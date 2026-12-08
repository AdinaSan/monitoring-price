import { useMemo } from "react";
import { categoryName, useCategoriesByIds, useSkusByIds } from "@/entities/catalog";
import { useChainsByIds } from "@/entities/location";
import { regionName, useRegions } from "@/entities/region";
import type { MetricPreviewItem } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import type { PreviewLookups } from "./preview-labels";

const NO_ITEMS: readonly MetricPreviewItem[] = [];

/** Непустые id без повторов — по ним запрашиваются названия. */
function uniqueIds(values: readonly (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => value !== null))];
}

/**
 * Названия сетей, регионов, категорий и SKU для строк предпросмотра. Сети, категории и SKU запрашиваются
 * только по id, которые есть в результате (`?ids=`, пачками по 100), поэтому подписаны все строки,
 * а не только первая страница справочника. До результата ничего не грузится.
 */
export function usePreviewLookups(items: readonly MetricPreviewItem[] | undefined): PreviewLookups {
  const { locale } = useLocale();
  const rows = items ?? NO_ITEMS;
  const chainIds = useMemo(() => uniqueIds(rows.map((row) => row.chain_id)), [rows]);
  const categoryIds = useMemo(() => uniqueIds(rows.map((row) => row.category_id)), [rows]);
  const skuIds = useMemo(() => uniqueIds(rows.map((row) => row.sku_id)), [rows]);
  const chains = useChainsByIds(chainIds);
  const regions = useRegions();
  const categories = useCategoriesByIds(categoryIds);
  const skus = useSkusByIds(skuIds);
  return useMemo(
    () => ({
      chains: new Map(chains.map((item) => [item.id, item.name])),
      regions: new Map((regions.data ?? []).map((item) => [item.id, regionName(item, locale)])),
      categories: new Map(categories.map((item) => [item.id, categoryName(item, locale)])),
      skus: new Map(skus.map((item) => [item.id, item.name])),
    }),
    [chains, regions.data, categories, skus, locale],
  );
}
