import type {
  Basket,
  BasketCompetitor,
  BasketItemSnapshot,
  BasketStore,
  BasketVersion,
  BasketVersionItem,
} from "../types";
import type { MockBasket, MockVersion, MockVersionItem } from "./baskets-state";
import type { MockContext } from "./context";
import { requireUser } from "./context";
import { findCity, type LocationState } from "./locations-state";
import { permissionsOf } from "./permissions";

/** Видит ли текущий сотрудник закупку и объём продаж (`purchase_price.view`). */
export function canSeeCommercial(ctx: MockContext): boolean {
  return permissionsOf(requireUser(ctx).user.role).includes("purchase_price.view");
}

export function activeVersion(row: MockBasket): MockVersion | undefined {
  return row.versions.find((item) => item.version.status === "active");
}

/** Активные маркеты корзины (архивные маркеты остаются привязанными, но в счётчик не входят). */
function storesCount(row: MockBasket, state: LocationState): number {
  return row.storeIds.filter((id) => state.stores.some((s) => s.id === id && !s.archivedAt)).length;
}

export function viewBasket(row: MockBasket, state: LocationState): Basket {
  const active = activeVersion(row);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    owner: row.owner,
    schedule: row.schedule,
    active_version: active
      ? {
          id: active.version.id,
          version: active.version.version,
          valid_from: active.version.valid_from,
          sales_period_from: active.version.sales_period_from,
          sales_period_to: active.version.sales_period_to,
          items_count: active.version.items_count,
        }
      : null,
    competitors_count: row.competitorChainIds.length,
    stores_count: storesCount(row, state),
    archived_at: row.archivedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function viewCompetitor(
  row: MockBasket,
  chainId: string,
  state: LocationState,
): BasketCompetitor {
  const chain = state.chains.find((item) => item.id === chainId);
  return {
    chain_id: chainId,
    name: chain?.name ?? "",
    kind: chain?.kind ?? "chain",
    archived: chain?.archivedAt !== null,
    stores_bound: state.stores.filter((s) => s.chainId === chainId && row.storeIds.includes(s.id))
      .length,
    added_at: row.createdAt,
  };
}

export function viewBasketStore(
  row: MockBasket,
  storeId: string,
  state: LocationState,
): BasketStore | null {
  const store = state.stores.find((item) => item.id === storeId);
  const chain = state.chains.find((item) => item.id === store?.chainId);
  const city = store ? findCity(state, store.cityId) : undefined;
  const region = state.regions.find((item) => item.id === city?.regionId);
  if (!store || !chain || !city || !region) return null;
  return {
    store_id: store.id,
    name: store.name,
    address: store.address,
    city_name: city.nameRu,
    chain: {
      id: chain.id,
      name: chain.name,
      kind: chain.kind,
      is_competitor: row.competitorChainIds.includes(chain.id),
    },
    region: {
      id: region.id,
      name_ru: region.name_ru,
      name_uz: region.name_uz,
      name_en: region.name_en,
    },
    archived: store.archivedAt !== null,
    bound_at: row.createdAt,
  };
}

export function viewVersion(item: MockVersion, commercial: boolean): BasketVersion {
  if (commercial) return item.version;
  const hidden: BasketVersion = { ...item.version };
  delete hidden.sales_volume_total;
  return hidden;
}

export function viewVersionItem(
  item: MockVersionItem,
  index: number,
  commercial: boolean,
): BasketVersionItem {
  const base: BasketVersionItem = {
    id: item.id,
    sku: { id: item.skuId, code: item.skuCode, name: item.skuName, archived: false },
    our_price: item.ourPrice,
    our_regular_price: item.ourRegularPrice,
    our_promo_until: item.ourPromoUntil,
    sort_order: index + 1,
  };
  return commercial
    ? { ...base, sales_volume: item.salesVolume, purchase_price: item.purchasePrice }
    : base;
}

export function snapshot(item: MockVersionItem, commercial: boolean): BasketItemSnapshot {
  const base: BasketItemSnapshot = {
    sku_id: item.skuId,
    sku_code: item.skuCode,
    sku_name: item.skuName,
    our_price: item.ourPrice,
    our_regular_price: item.ourRegularPrice,
    our_promo_until: item.ourPromoUntil,
  };
  return commercial
    ? { ...base, sales_volume: item.salesVolume, purchase_price: item.purchasePrice }
    : base;
}
