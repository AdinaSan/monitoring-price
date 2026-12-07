import type { ReserveMode, SetStoreRoleRequest, Store, StoreRole } from "@/shared/api";

/** Режим резервного маркета, пока не выбран другой (как на сервере). */
export const DEFAULT_RESERVE_MODE: ReserveMode = "missing_only";

/** Тело запроса: `reserve_mode` только у резервного. */
export function buildRoleRequest(role: StoreRole, mode: ReserveMode): SetStoreRoleRequest {
  return role === "reserve" ? { role, reserve_mode: mode } : { role };
}

/** Что выбрано отличается от текущей роли маркета. */
export function isRoleChanged(
  store: Pick<Store, "role" | "reserve_mode">,
  role: StoreRole,
  mode: ReserveMode,
): boolean {
  if (store.role !== role) return true;
  return role === "reserve" && (store.reserve_mode ?? DEFAULT_RESERVE_MODE) !== mode;
}

/**
 * Основной маркет той же сети и региона, которого вытеснит выбор: он станет резервным.
 * `null`, если маркет не становится основным, уже основной или основного в сети и регионе пока нет.
 */
export function displacedPrimary(
  siblings: readonly Pick<Store, "id" | "name" | "role" | "archived_at">[],
  store: Pick<Store, "id" | "role">,
  nextRole: StoreRole,
): Pick<Store, "id" | "name"> | null {
  if (nextRole !== "primary" || store.role === "primary") return null;
  return (
    siblings.find(
      (item) => item.id !== store.id && item.role === "primary" && item.archived_at === null,
    ) ?? null
  );
}
