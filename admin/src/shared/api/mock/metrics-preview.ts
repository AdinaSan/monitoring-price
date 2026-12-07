import type { MetricLevel, MetricPreviewItem } from "../types";
import { seedCategories, seedSkus } from "./catalog-seed";
import type { LocationState } from "./locations-state";
import { MOCK_REGIONS } from "./seed";

const PREVIEW_REGIONS = 2;
const PREVIEW_CHAINS = 3;
const PREVIEW_SKUS = 6;
const PREVIEW_CATEGORIES = 3;
const PREVIEW_KMS = 3;
const SPREAD = 1000;
const MONEY_SCALE = 12_000;

type Slice = Pick<
  MetricPreviewItem,
  "chain_id" | "region_id" | "sku_id" | "category_id" | "km_number"
>;

const NONE: Slice = {
  chain_id: null,
  region_id: null,
  sku_id: null,
  category_id: null,
  km_number: null,
};

function seedOf(formula: string): number {
  let sum = 0;
  for (let index = 0; index < formula.length; index += 1) sum += formula.charCodeAt(index);
  return sum;
}

/**
 * Значения для предпросмотра в моке: детерминированные числа по формуле и разрезу, не расчёт.
 * Каждая седьмая строка — «посчитать нельзя» (`value: null`), как у бэкенда при пустых данных.
 */
export function buildMockPreview(
  level: MetricLevel,
  formula: string,
  locations: LocationState,
): MetricPreviewItem[] {
  const seed = seedOf(formula);
  const regions = MOCK_REGIONS.slice(0, PREVIEW_REGIONS);
  const chains = locations.chains.slice(0, PREVIEW_CHAINS);
  const categories = seedCategories().slice(0, PREVIEW_CATEGORIES);
  const skus = seedSkus(seedCategories()).slice(0, PREVIEW_SKUS);

  const slices: Slice[] = (() => {
    switch (level) {
      case "sku":
        return regions.flatMap((region) =>
          skus.map((sku) => ({ ...NONE, region_id: region.id, sku_id: sku.id })),
        );
      case "competitor":
        return [
          ...chains.flatMap((chain) =>
            regions.map((region) => ({ ...NONE, chain_id: chain.id, region_id: region.id })),
          ),
          ...chains.map((chain) => ({ ...NONE, chain_id: chain.id })),
        ];
      case "category":
        return chains.flatMap((chain) =>
          categories.map((category) => ({ ...NONE, chain_id: chain.id, category_id: category.id })),
        );
      case "km":
        return chains.flatMap((chain) =>
          Array.from({ length: PREVIEW_KMS }, (_, index) => ({
            ...NONE,
            chain_id: chain.id,
            km_number: index + 1,
          })),
        );
      case "region":
        return regions.map((region) => ({ ...NONE, region_id: region.id }));
      case "basket":
        return [NONE, ...regions.map((region) => ({ ...NONE, region_id: region.id }))];
      case "wave":
        return [NONE];
    }
  })();

  // Формула без деления над ценой — скорее в сумах, иначе доля или индекс около единицы.
  const scale = !formula.includes("/") && formula.includes("price") ? MONEY_SCALE : 1;
  return slices.map((slice, index) => ({
    ...slice,
    value:
      (seed + index) % 7 === 6
        ? null
        : Math.round((((seed * (index + 3)) % SPREAD) / SPREAD + 0.5) * scale * 1000) / 1000,
    rows: 4 + ((seed + index) % 9),
  }));
}
