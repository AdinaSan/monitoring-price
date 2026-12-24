import type { CompositionCatalog } from "./basket-composition";
import type { CatalogState } from "./catalog-state";
import type { LocationState } from "./locations-state";
import { priceKey, type SkuPricingState } from "./sku-pricing-state";

/** Цена, которая встречается чаще всех; при равенстве — меньшая (как на сервере); цен нет — `null`. */
export function mostCommonPrice(prices: readonly number[]): number | null {
  const counts = new Map<number, number>();
  for (const price of prices) counts.set(price, (counts.get(price) ?? 0) + 1);
  const [best] = [...counts].sort(([a, countA], [b, countB]) => countB - countA || a - b);
  return best?.[0] ?? null;
}

/**
 * Справочник для состава корзины поверх общего состояния мока: те же SKU и наборы, что в каталоге,
 * цены и продажи — из «Цен и продаж». Всё читается при каждом вызове, поэтому правки видны сразу.
 */
export function createCompositionCatalog(
  catalog: CatalogState,
  locations: LocationState,
  pricing: SkuPricingState,
): CompositionCatalog {
  return {
    skus: () => catalog.skus,
    setsOf: (sku) => sku.sets,
    priceOf: (sku) =>
      mostCommonPrice(
        locations.ourStores
          .filter((store) => store.archivedAt === null)
          .flatMap((store) => pricing.prices.get(priceKey(store.id, sku.id))?.price ?? []),
      ),
    salesOf: (sku) => pricing.sales.get(sku.id)?.volume ?? null,
  };
}
