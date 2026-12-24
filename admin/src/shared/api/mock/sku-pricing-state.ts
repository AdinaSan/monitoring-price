import type { Sku, SkuPricingStatus, SkuSales, SkuSetsOverview, SkuStorePrice } from "../types";
import { SKU_SETS } from "../types";
import type { CatalogState } from "./catalog-state";
import type { LocationState } from "./locations-state";

/** Цена SKU в магазине и продажи SKU в памяти мока. */
export interface MockPrice {
  price: number;
  regularPrice: number | null;
  promoUntil: string | null;
  updatedAt: string;
}
export interface MockSales {
  volume: number;
  purchasePrice: number | null;
  periodFrom: string | null;
  periodTo: string | null;
  updatedAt: string;
}
export interface SkuPricingState {
  /** Ключ — `priceKey(ourStoreId, skuId)`. */
  prices: Map<string, MockPrice>;
  sales: Map<string, MockSales>;
}

export const priceKey = (ourStoreId: string, skuId: string) => `${ourStoreId}:${skuId}`;

const SEED_UPDATED_AT = "2026-12-05T08:30:00.000Z";
const SEED_PERIOD = { periodFrom: "2026-11-25", periodTo: "2026-12-05" };
/** Цены и продажи есть у всех SKU из наборов (`SET_RANGES` в catalog-seed), кроме нескольких. */
const SEEDED_SKUS = 36;
/** Каждый десятый из первых SKU — без цены, каждый одиннадцатый — без продаж. */
const NO_PRICE_PERIOD = 10;
const NO_SALES_PERIOD = 11;
const PROMO_PERIOD = 6;
const PROMO_UNTIL = "2026-12-31";

export const mockPriceOf = (n: number) => 8_900 + (n % 9) * 1_700;

export function seedSkuPricing(catalog: CatalogState, locations: LocationState): SkuPricingState {
  const prices = new Map<string, MockPrice>();
  const sales = new Map<string, MockSales>();
  catalog.skus.slice(0, SEEDED_SKUS).forEach((sku, index) => {
    const n = index + 1;
    const price = mockPriceOf(n);
    const promo = n % PROMO_PERIOD === 0;
    if (n % NO_PRICE_PERIOD !== 0) {
      for (const store of locations.ourStores.filter((item) => item.archivedAt === null)) {
        prices.set(priceKey(store.id, sku.id), {
          price,
          regularPrice: promo ? price + 2_000 : null,
          promoUntil: promo ? PROMO_UNTIL : null,
          updatedAt: SEED_UPDATED_AT,
        });
      }
    }
    if (n % NO_SALES_PERIOD !== 0) {
      sales.set(sku.id, {
        volume: 900 + n * 137,
        purchasePrice: Math.round(price * 0.8),
        ...SEED_PERIOD,
        updatedAt: SEED_UPDATED_AT,
      });
    }
  });
  return { prices, sales };
}

const latest = (dates: readonly string[]) => [...dates].sort().at(-1) ?? null;

function readiness(state: SkuPricingState, locations: LocationState, skus: readonly Sku[]) {
  const stores = locations.ourStores.filter((item) => item.archivedAt === null);
  return {
    withoutPrice: skus.filter(
      (sku) => !stores.some((store) => state.prices.has(priceKey(store.id, sku.id))),
    ).length,
    withoutSales: skus.filter((sku) => !state.sales.has(sku.id)).length,
  };
}

export function pricingStatus(
  state: SkuPricingState,
  catalog: CatalogState,
  locations: LocationState,
): SkuPricingStatus {
  const inSets = catalog.skus.filter((sku) => sku.archived_at === null && sku.sets.length > 0);
  const missing = readiness(state, locations, inSets);
  return {
    prices_updated_at: latest([...state.prices.values()].map((item) => item.updatedAt)),
    prices_count: state.prices.size,
    sales_updated_at: latest([...state.sales.values()].map((item) => item.updatedAt)),
    sales_count: state.sales.size,
    skus_with_set_count: inSets.length,
    without_price_count: missing.withoutPrice,
    without_sales_count: missing.withoutSales,
  };
}

export function setsOverview(
  state: SkuPricingState,
  catalog: CatalogState,
  locations: LocationState,
): SkuSetsOverview {
  const active = catalog.skus.filter((sku) => sku.archived_at === null);
  return {
    items: SKU_SETS.map((set) => {
      const inSet = active.filter((sku) => sku.sets.includes(set));
      const missing = readiness(state, locations, inSet);
      return {
        set,
        skus_count: inSet.length,
        without_price_count: missing.withoutPrice,
        without_sales_count: missing.withoutSales,
      };
    }),
    without_set_count: active.filter((sku) => sku.sets.length === 0).length,
  };
}

const refOf = (sku: Sku) => ({
  sku_id: sku.id,
  sku_code: sku.code,
  sku_name: sku.name,
  sets: sku.sets,
});

export function viewStorePrice(sku: Sku, row: MockPrice | undefined): SkuStorePrice {
  const regular = row?.regularPrice ?? null;
  return {
    ...refOf(sku),
    price: row?.price ?? null,
    regular_price: regular,
    is_promo: row !== undefined && regular !== null && regular > row.price,
    promo_until: row?.promoUntil ?? null,
    updated_at: row?.updatedAt ?? null,
  };
}

export function viewSales(sku: Sku, row: MockSales | undefined, commercial: boolean): SkuSales {
  return {
    ...refOf(sku),
    ...(commercial
      ? { sales_volume: row?.volume ?? null, purchase_price: row?.purchasePrice ?? null }
      : {}),
    period_from: row?.periodFrom ?? null,
    period_to: row?.periodTo ?? null,
    updated_at: row?.updatedAt ?? null,
  };
}
