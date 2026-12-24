import type {
  BoundBasket,
  Chain,
  ChainKind,
  City,
  OurStore,
  OurStoreDetail,
  OurStorePrice,
  OurStorePriceGap,
  RegionAdmin,
  ReserveMode,
  Store,
  StoreDetail,
  StoreRole,
} from "../types";
import { MOCK_BASKET_REFS } from "./locations-seed";

/** Хранимые записи мока; ответы API (с названиями и счётчиками) собираются из них функциями ниже. */
export interface CityRow {
  id: string;
  regionId: string;
  nameRu: string;
  nameUz: string;
  nameEn: string;
  archivedAt: string | null;
}
export interface ChainRow {
  id: string;
  name: string;
  kind: ChainKind;
  /** «В филиалах разные цены»: каждый маркет сети — основной. */
  pricesDiffer: boolean;
  archivedAt: string | null;
}
export interface StoreRow {
  id: string;
  chainId: string;
  cityId: string;
  name: string;
  address: string;
  ourStoreId: string | null;
  role: StoreRole;
  reserveMode: ReserveMode | null;
  archivedAt: string | null;
}
export interface OurStoreRow {
  id: string;
  code: string;
  name: string;
  cityId: string;
  address: string;
  archivedAt: string | null;
}
export interface LocationState {
  regions: RegionAdmin[];
  cities: CityRow[];
  chains: ChainRow[];
  stores: StoreRow[];
  ourStores: OurStoreRow[];
  prices: Map<string, OurStorePrice[]>;
  /** Позиции корзин без цены магазина (создаются через `PUT /prices`). */
  gaps: Map<string, OurStorePriceGap[]>;
}

// ── Сборка ответов API ──

export function findCity(state: LocationState, id: string): CityRow | undefined {
  return state.cities.find((item) => item.id === id);
}

export function regionOf(state: LocationState, city: CityRow): RegionAdmin | undefined {
  return state.regions.find((item) => item.id === city.regionId);
}

function activeStoresIn(state: LocationState, predicate: (store: StoreRow) => boolean): number {
  return state.stores.filter((store) => store.archivedAt === null && predicate(store)).length;
}

/** Регион со счётчиками действующих городов, маркетов и наших магазинов. */
export function viewRegion(state: LocationState, region: RegionAdmin): RegionAdmin {
  const cityIds = state.cities.filter((c) => c.regionId === region.id).map((c) => c.id);
  return {
    ...region,
    cities_count: state.cities.filter((c) => c.regionId === region.id && !c.archivedAt).length,
    stores_count: activeStoresIn(state, (s) => cityIds.includes(s.cityId)),
    our_stores_count: state.ourStores.filter((o) => !o.archivedAt && cityIds.includes(o.cityId))
      .length,
  };
}

export function viewCity(state: LocationState, row: CityRow): City {
  return {
    id: row.id,
    region_id: row.regionId,
    region_name_ru: state.regions.find((r) => r.id === row.regionId)?.name_ru ?? "",
    name_ru: row.nameRu,
    name_uz: row.nameUz,
    name_en: row.nameEn,
    archived_at: row.archivedAt,
    stores_count: activeStoresIn(state, (s) => s.cityId === row.id),
    our_stores_count: state.ourStores.filter((o) => !o.archivedAt && o.cityId === row.id).length,
  };
}

export function viewChain(state: LocationState, row: ChainRow): Chain {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    prices_differ: row.pricesDiffer,
    archived_at: row.archivedAt,
    stores_count: activeStoresIn(state, (s) => s.chainId === row.id),
  };
}

/** Перевод, а если его нет (пусто) — русское название. */
function translated(value: string | undefined, fallback: string | undefined): string {
  return value === undefined || value === "" ? (fallback ?? "") : value;
}

/** Названия города и региона на трёх языках (перевод города необязателен — тогда русское). */
function placeNames(state: LocationState, city: CityRow | undefined) {
  const region = city ? regionOf(state, city) : undefined;
  return {
    city_name_ru: city?.nameRu ?? "",
    city_name_uz: translated(city?.nameUz, city?.nameRu),
    city_name_en: translated(city?.nameEn, city?.nameRu),
    region_id: region?.id ?? "",
    region_name_ru: region?.name_ru ?? "",
    region_name_uz: region?.name_uz ?? "",
    region_name_en: region?.name_en ?? "",
  };
}

/** Маркет без списка корзин (строка списка). */
export function viewStoreItem(state: LocationState, row: StoreRow): Store {
  const chain = state.chains.find((c) => c.id === row.chainId);
  const city = findCity(state, row.cityId);
  const our = state.ourStores.find((o) => o.id === row.ourStoreId);
  return {
    id: row.id,
    chain_id: row.chainId,
    chain_name: chain?.name ?? "",
    kind: chain?.kind ?? "chain",
    city_id: row.cityId,
    ...placeNames(state, city),
    name: row.name,
    address: row.address,
    our_store: our ? { id: our.id, code: our.code, name: our.name } : null,
    role: row.role,
    reserve_mode: row.reserveMode,
    archived_at: row.archivedAt,
    baskets_count: boundBaskets(row).length,
  };
}

/** Корзины маркета: у всех KVI, у пары с нашим магазином ещё First Price. */
function boundBaskets(row: StoreRow): BoundBasket[] {
  const [kvi, , firstPrice] = MOCK_BASKET_REFS;
  return [kvi, row.ourStoreId ? firstPrice : undefined].filter((item) => item !== undefined);
}

export function viewStore(state: LocationState, row: StoreRow): StoreDetail {
  return { ...viewStoreItem(state, row), baskets: boundBaskets(row) };
}

export function viewOurStoreItem(state: LocationState, row: OurStoreRow): OurStore {
  const city = findCity(state, row.cityId);
  const paired = state.stores.filter((s) => s.ourStoreId === row.id && !s.archivedAt);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    city_id: row.cityId,
    ...placeNames(state, city),
    address: row.address,
    archived_at: row.archivedAt,
    paired_stores_count: paired.length,
    prices_count: state.prices.get(row.id)?.length ?? 0,
  };
}

export function viewOurStore(state: LocationState, row: OurStoreRow): OurStoreDetail {
  const paired = state.stores.filter((s) => s.ourStoreId === row.id && !s.archivedAt);
  return {
    ...viewOurStoreItem(state, row),
    paired_stores: paired.map((s) => {
      const chain = state.chains.find((c) => c.id === s.chainId);
      return {
        id: s.id,
        name: s.name,
        chain_name: chain?.name ?? "",
        kind: chain?.kind ?? "chain",
      };
    }),
  };
}
