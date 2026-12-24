import { notFoundError } from "./errors";
import { findCity, type LocationState, type StoreRow } from "./locations-state";
import { locationArchivedError, pairRegionMismatchError } from "./settings-errors";
import { validationError } from "./staff-validation";
import { initialRole } from "./store-role";

export interface NewStoreInput {
  chainId: string;
  cityId: string;
  name: string;
  address: string;
  ourStoreId: string | null;
}

/** Проверки маркета как на бэкенде: общие для `/admin/stores` и `/admin/competitors`. */
export function createStoreChecks(state: LocationState) {
  const regionOfCity = (cityId: string) => findCity(state, cityId)?.regionId;
  return {
    regionOfCity,
    assertNamed: (name: string | undefined) => {
      if (name?.trim() === "") {
        throw validationError([{ path: "name", code: "invalid", message: "Required" }]);
      }
    },
    assertCityActive: (cityId: string) => {
      const city = findCity(state, cityId);
      if (!city) throw validationError([{ path: "city_id", code: "invalid", message: "Unknown" }]);
      if (city.archivedAt !== null) throw locationArchivedError();
    },
    assertChainActive: (chainId: string) => {
      const chain = state.chains.find((item) => item.id === chainId);
      if (!chain) {
        throw validationError([{ path: "chain_id", code: "invalid", message: "Unknown" }]);
      }
      if (chain.archivedAt !== null) throw locationArchivedError();
    },
    assertPair: (cityId: string, ourStoreId: string) => {
      const our = state.ourStores.find((item) => item.id === ourStoreId);
      if (!our) throw notFoundError();
      if (our.archivedAt !== null) throw locationArchivedError();
      const storeRegion = regionOfCity(cityId);
      const ourRegion = regionOfCity(our.cityId);
      if (storeRegion !== ourRegion) {
        throw pairRegionMismatchError({
          our_store_id: ourStoreId,
          store_region_id: storeRegion ?? null,
          our_store_region_id: ourRegion ?? null,
        });
      }
    },
  };
}

/** Добавляет уже проверенный маркет; роль — по правилу «один основной в регионе». */
export function insertStore(state: LocationState, id: string, input: NewStoreInput): StoreRow {
  const row: StoreRow = { ...input, id, role: "primary", reserveMode: null, archivedAt: null };
  Object.assign(row, initialRole(state, row));
  state.stores.push(row);
  return row;
}
