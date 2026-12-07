import type { SetStoreRoleRequest } from "../types";
import { findCity, type LocationState, type StoreRow } from "./locations-state";

/** Режим резервного маркета по умолчанию, как на бэкенде. */
export const DEFAULT_RESERVE_MODE = "missing_only";

function regionOfStore(state: LocationState, store: StoreRow): string | undefined {
  return findCity(state, store.cityId)?.regionId;
}

/** Действующие основные маркеты той же сети и региона, кроме самого маркета. */
export function primaryPeers(state: LocationState, store: StoreRow): StoreRow[] {
  const region = regionOfStore(state, store);
  return state.stores.filter(
    (item) =>
      item.id !== store.id &&
      item.archivedAt === null &&
      item.role === "primary" &&
      item.chainId === store.chainId &&
      regionOfStore(state, item) === region,
  );
}

/**
 * Задаёт роль как бэкенд (`PUT /admin/stores/{id}/role`): один основной на сеть и регион, новый основной вытесняет
 * прежнего в резервные с `missing_only`; у основного режима нет, у резервного по умолчанию `missing_only`.
 */
export function applyStoreRole(
  state: LocationState,
  store: StoreRow,
  request: SetStoreRoleRequest,
): void {
  if (request.role === "primary") {
    for (const peer of primaryPeers(state, store)) {
      Object.assign(peer, { role: "reserve", reserveMode: DEFAULT_RESERVE_MODE });
    }
    Object.assign(store, { role: "primary", reserveMode: null });
    return;
  }
  Object.assign(store, {
    role: "reserve",
    reserveMode: request.reserve_mode ?? DEFAULT_RESERVE_MODE,
  });
}

/** Роль нового маркета: основной, если в его сети и регионе основного ещё нет, иначе резервный. */
export function initialRole(
  state: LocationState,
  store: StoreRow,
): Pick<StoreRow, "role" | "reserveMode"> {
  return primaryPeers(state, store).length === 0
    ? { role: "primary", reserveMode: null }
    : { role: "reserve", reserveMode: DEFAULT_RESERVE_MODE };
}
