import { useMemo } from "react";
import { categoryName, useCategories, useSkus } from "@/entities/catalog";
import { useChains } from "@/entities/location";
import { regionName, useRegions } from "@/entities/region";
import { useLocale } from "@/shared/i18n";
import type { PreviewLookups } from "./preview-labels";

/** Размер страницы справочников (максимум API): названия резолвятся по первой странице, остальное — хвост id. */
const LOOKUP_PAGE_SIZE = 100;

/**
 * Названия сетей, регионов, категорий и SKU для строк предпросмотра — через обычные хуки справочников.
 * SKU грузятся только когда нужны (`needSkus`: разрез по SKU).
 */
export function usePreviewLookups(needSkus: boolean): PreviewLookups {
  const { locale } = useLocale();
  const chains = useChains({ page_size: LOOKUP_PAGE_SIZE, status: "all" });
  const regions = useRegions();
  const categories = useCategories({ page_size: LOOKUP_PAGE_SIZE, archive: "all" });
  const skus = useSkus({ page_size: LOOKUP_PAGE_SIZE, archive: "all" }, needSkus);
  return useMemo(
    () => ({
      chains: new Map((chains.data?.items ?? []).map((item) => [item.id, item.name])),
      regions: new Map((regions.data ?? []).map((item) => [item.id, regionName(item, locale)])),
      categories: new Map(
        (categories.data?.items ?? []).map((item) => [item.id, categoryName(item, locale)]),
      ),
      skus: new Map((skus.data?.items ?? []).map((item) => [item.id, item.name])),
    }),
    [chains.data, regions.data, categories.data, skus.data, locale],
  );
}
