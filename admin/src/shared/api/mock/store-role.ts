import type { SetStoreRoleRequest } from "../types";
import { findCity, type LocationState, type StoreRow } from "./locations-state";
import { validationError } from "./staff-validation";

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

type RoleState = Pick<StoreRow, "role" | "reserveMode">;
const PRIMARY: RoleState = { role: "primary", reserveMode: null };
const RESERVE: RoleState = { role: "reserve", reserveMode: DEFAULT_RESERVE_MODE };

function pricesDiffer(state: LocationState, store: StoreRow): boolean {
  return state.chains.find((chain) => chain.id === store.chainId)?.pricesDiffer ?? false;
}

/**
 * Задаёт роль как бэкенд (`PUT /admin/stores/{id}/role`): один основной на сеть и регион, новый основной вытесняет
 * прежнего в резервные с `missing_only`; у основного режима нет, у резервного по умолчанию `missing_only`.
 * У сети с разными ценами в филиалах все маркеты основные: резервным сделать нельзя.
 */
export function applyStoreRole(
  state: LocationState,
  store: StoreRow,
  request: SetStoreRoleRequest,
): void {
  if (request.role === "primary") {
    if (!pricesDiffer(state, store)) {
      for (const peer of primaryPeers(state, store)) Object.assign(peer, RESERVE);
    }
    Object.assign(store, PRIMARY);
    return;
  }
  if (pricesDiffer(state, store)) {
    throw validationError([
      { path: "role", code: "invalid", message: "Every store of this chain is checked" },
    ]);
  }
  Object.assign(store, {
    role: "reserve",
    reserveMode: request.reserve_mode ?? DEFAULT_RESERVE_MODE,
  });
}

/** Роль нового маркета: основной, если в его сети и регионе основного ещё нет, иначе резервный. */
export function initialRole(state: LocationState, store: StoreRow): RoleState {
  return pricesDiffer(state, store) || primaryPeers(state, store).length === 0 ? PRIMARY : RESERVE;
}

/** Маркет перенесён или вернулся из архива: роль как у нового; оставшийся резервным сохраняет режим. */
export function settleRole(state: LocationState, store: StoreRow): void {
  const next = initialRole(state, store);
  if (next.role !== store.role) Object.assign(store, next);
}

/** Смена «в филиалах разные цены»: включили — все основные; выключили — в регионе остаётся первый. */
export function applyPricesDiffer(state: LocationState, chainId: string): void {
  const stores = state.stores.filter(
    (store) => store.chainId === chainId && store.archivedAt === null,
  );
  const kept = new Set<string | undefined>();
  for (const store of stores) {
    if (pricesDiffer(state, store)) {
      Object.assign(store, PRIMARY);
    } else if (store.role === "primary") {
      const region = regionOfStore(state, store);
      if (kept.has(region)) Object.assign(store, RESERVE);
      kept.add(region);
    }
  }
}
