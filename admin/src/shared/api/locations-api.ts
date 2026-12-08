import type {
  ChainPage,
  Chain,
  ChainsQuery,
  CitiesQuery,
  City,
  CityPage,
  CreateChainRequest,
  CreateCityRequest,
  CreateOurStoreRequest,
  CreateRegionRequest,
  CreateStoreRequest,
  LocationStatus,
  OurStoreDetail,
  OurStorePage,
  OurStorePriceGapPage,
  OurStorePricePage,
  OurStorePriceInput,
  OurStorePricesQuery,
  OurStoresQuery,
  RegionAdmin,
  SetStoreRoleRequest,
  StoreDetail,
  StorePage,
  StoresQuery,
  UpdateChainRequest,
  UpdateCityRequest,
  UpdateOurStoreRequest,
  UpdateRegionRequest,
  UpdateStoreRequest,
} from "./types";

/**
 * Регионы, города, сети и базары, маркеты конкурентов (`Admin · Settings · Locations`)
 * и наши магазины с ценами (`Admin · Settings · Our stores`).
 * Запись — `settings.manage`; чтение не суперадмином ограничено его регионами (иначе 403 `FORBIDDEN`).
 */
export interface LocationsApi {
  /** `GET /admin/regions?status=` со счётчиками городов, маркетов и наших магазинов. */
  listRegionsAdmin: (status: LocationStatus) => Promise<RegionAdmin[]>;
  /** `POST /admin/regions`: 409 `REGION_CODE_TAKEN`. */
  createRegion: (body: CreateRegionRequest) => Promise<RegionAdmin>;
  updateRegion: (id: string, body: UpdateRegionRequest) => Promise<RegionAdmin>;
  /** 409 `LOCATION_IN_USE` с числом действующих маркетов и наших магазинов. */
  archiveRegion: (id: string) => Promise<RegionAdmin>;
  restoreRegion: (id: string) => Promise<RegionAdmin>;

  listCities: (query: CitiesQuery) => Promise<CityPage>;
  /** 409 `LOCATION_NAME_TAKEN`, 422 `LOCATION_ARCHIVED` (регион в архиве). */
  createCity: (body: CreateCityRequest) => Promise<City>;
  updateCity: (id: string, body: UpdateCityRequest) => Promise<City>;
  archiveCity: (id: string) => Promise<City>;
  restoreCity: (id: string) => Promise<City>;

  listChains: (query: ChainsQuery) => Promise<ChainPage>;
  createChain: (body: CreateChainRequest) => Promise<Chain>;
  updateChain: (id: string, body: UpdateChainRequest) => Promise<Chain>;
  /** Архив сети архивирует и её маркеты. */
  archiveChain: (id: string) => Promise<Chain>;
  restoreChain: (id: string) => Promise<Chain>;

  listStores: (query: StoresQuery) => Promise<StorePage>;
  /** Карточка с привязанными корзинами и парой. */
  getStore: (id: string) => Promise<StoreDetail>;
  createStore: (body: CreateStoreRequest) => Promise<StoreDetail>;
  updateStore: (id: string, body: UpdateStoreRequest) => Promise<StoreDetail>;
  archiveStore: (id: string) => Promise<StoreDetail>;
  restoreStore: (id: string) => Promise<StoreDetail>;
  /** `PUT /admin/stores/{id}/our-store`: 422 `STORE_PAIR_REGION_MISMATCH` / `LOCATION_ARCHIVED`. */
  pairStore: (id: string, ourStoreId: string) => Promise<StoreDetail>;
  /** `DELETE /admin/stores/{id}/our-store`. */
  unpairStore: (id: string) => Promise<StoreDetail>;
  /**
   * `PUT /admin/stores/{id}/role` (`settings.manage`): основной или резервный маркет сети в регионе.
   * Новый основной вытесняет прежнего основного той же сети и региона в резервные (`missing_only`);
   * `reserve_mode` — только для `reserve`. Действует со следующих волн и заданий. 422 `LOCATION_ARCHIVED`.
   */
  setStoreRole: (id: string, body: SetStoreRoleRequest) => Promise<StoreDetail>;

  listOurStores: (query: OurStoresQuery) => Promise<OurStorePage>;
  getOurStore: (id: string) => Promise<OurStoreDetail>;
  /** 409 `LOCATION_NAME_TAKEN` (код занят). */
  createOurStore: (body: CreateOurStoreRequest) => Promise<OurStoreDetail>;
  updateOurStore: (id: string, body: UpdateOurStoreRequest) => Promise<OurStoreDetail>;
  /** 409 `LOCATION_IN_USE`, пока есть действующие парные маркеты. */
  archiveOurStore: (id: string) => Promise<OurStoreDetail>;
  restoreOurStore: (id: string) => Promise<OurStoreDetail>;
  listOurStorePrices: (id: string, query: OurStorePricesQuery) => Promise<OurStorePricePage>;
  /** `GET /admin/our-stores/{id}/prices/missing`: позиции корзин, для которых у магазина ещё нет цены. */
  listOurStorePriceGaps: (id: string, query: OurStorePricesQuery) => Promise<OurStorePriceGapPage>;
  /** `PUT /admin/our-stores/{id}/prices`: создаёт новые и обновляет существующие, 1–500 позиций, `regular_price` ≥ `price`. */
  upsertOurStorePrices: (id: string, items: readonly OurStorePriceInput[]) => Promise<void>;
  removeOurStorePrice: (id: string, basketItemId: string) => Promise<void>;
}
