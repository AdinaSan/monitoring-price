import type { AdminApi } from "../admin-api";
import type { Sku, SkuSetFilter } from "../types";
import { canSeeCommercial } from "./baskets-views";
import type { CatalogState } from "./catalog-state";
import { matchesText, MOCK_NOW_ISO, paginate } from "./common";
import { requireSuper, type MockContext } from "./context";
import { notFoundError } from "./errors";
import type { LocationState, OurStoreRow } from "./locations-state";
import { catalogItemArchivedError, locationArchivedError } from "./settings-errors";
import {
  priceKey,
  pricingStatus,
  setsOverview,
  viewSales,
  viewStorePrice,
  type SkuPricingState,
} from "./sku-pricing-state";
import { validationError } from "./staff-validation";

type SkuPricingHandlers = Pick<
  AdminApi,
  | "getSkuSets"
  | "getSkuPricingStatus"
  | "listSkuStorePrices"
  | "saveSkuStorePrice"
  | "removeSkuStorePrice"
  | "getSkuSales"
>;

/** Фильтр «Набор»: набор, `none` — без набора, не задан — любые. */
export function matchesSet(sku: Sku, filter: SkuSetFilter | undefined): boolean {
  if (filter === undefined) return true;
  return filter === "none" ? sku.sets.length === 0 : sku.sets.includes(filter);
}

/** Цены наших магазинов для всех корзин, продажи SKU и сводка по наборам. */
export function createSkuPricingHandlers(
  ctx: MockContext,
  catalog: CatalogState,
  locations: LocationState,
  state: SkuPricingState,
): SkuPricingHandlers {
  const findSku = (id: string): Sku => {
    const found = catalog.skus.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const findStore = (id: string): OurStoreRow => {
    const found = locations.ourStores.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };

  return {
    getSkuSets: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return setsOverview(state, catalog, locations);
    },
    getSkuPricingStatus: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return pricingStatus(state, catalog, locations);
    },
    listSkuStorePrices: async (ourStoreId, query) => {
      await ctx.pause();
      requireSuper(ctx);
      findStore(ourStoreId);
      const wantsPrice = query.has_price !== "false";
      const found = catalog.skus
        .filter((sku) => sku.archived_at === null)
        .filter((sku) => state.prices.has(priceKey(ourStoreId, sku.id)) === wantsPrice)
        .filter((sku) => matchesSet(sku, query.set))
        .filter((sku) => matchesText(query.q, sku.code, sku.name))
        .sort((a, b) => a.name.localeCompare(b.name, "ru"))
        .map((sku) => viewStorePrice(sku, state.prices.get(priceKey(ourStoreId, sku.id))));
      return paginate(found, query.page, query.page_size);
    },
    saveSkuStorePrice: async (ourStoreId, skuId, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const store = findStore(ourStoreId);
      if (store.archivedAt !== null) throw locationArchivedError();
      const sku = findSku(skuId);
      if (sku.archived_at !== null) throw catalogItemArchivedError();
      const regular = body.regular_price ?? null;
      if (regular !== null && regular < body.price) {
        throw validationError([
          { path: "regular_price", code: "invalid", message: "Below shelf price" },
        ]);
      }
      const row = {
        price: body.price,
        regularPrice: regular,
        promoUntil: body.promo_until ?? null,
        updatedAt: MOCK_NOW_ISO,
      };
      state.prices.set(priceKey(ourStoreId, skuId), row);
      return viewStorePrice(sku, row);
    },
    removeSkuStorePrice: async (ourStoreId, skuId) => {
      await ctx.pause();
      requireSuper(ctx);
      findStore(ourStoreId);
      if (!state.prices.delete(priceKey(ourStoreId, skuId))) throw notFoundError();
    },
    getSkuSales: async (skuId) => {
      await ctx.pause();
      requireSuper(ctx);
      return viewSales(findSku(skuId), state.sales.get(skuId), canSeeCommercial(ctx));
    },
  };
}
