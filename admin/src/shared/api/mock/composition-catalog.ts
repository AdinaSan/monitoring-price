import type { Sku, SkuSet } from "../types";
import type { CompositionCatalog } from "./basket-composition";
import { seedCategories, seedSkus } from "./catalog-seed";

const BASE_PRICE = 9_500;
const PRICE_STEP = 700;
const SETS: readonly SkuSet[] = ["kvi", "skvi", "top", "first_price"];
/** Каждый N-й SKU демо-справочника без цены и без продаж — чтобы мастер показал предупреждение. */
const NO_PRICE_EVERY = 17;
const NO_SALES_EVERY = 23;

/**
 * Демо-справочник для состава корзины: наборы раздаются по порядку SKU (каждый третий — в KVI,
 * часть SKU в двух наборах), у нескольких SKU нет цены Korzinka или объёма продаж.
 */
export function seedCompositionCatalog(): CompositionCatalog {
  const skus = seedSkus(seedCategories());
  const index = new Map(skus.map((sku, position) => [sku.id, position]));
  const at = (sku: Sku) => index.get(sku.id) ?? 0;
  return {
    skus: () => skus,
    setsOf: (sku) => {
      const position = at(sku);
      const own = SETS[position % SETS.length];
      const sets = own && position % 3 !== 2 ? [own] : [];
      return position % 9 === 0 ? [...new Set<SkuSet>([...sets, "kvi", "top"])] : sets;
    },
    priceOf: (sku) =>
      at(sku) % NO_PRICE_EVERY === NO_PRICE_EVERY - 1
        ? null
        : BASE_PRICE + (at(sku) % 9) * PRICE_STEP,
    salesOf: (sku) =>
      at(sku) % NO_SALES_EVERY === NO_SALES_EVERY - 1 ? null : 1_200 + ((at(sku) * 37) % 9_000),
  };
}
