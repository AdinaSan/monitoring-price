import type { Me, Permission } from "@/shared/api";
import { ROUTE_PERMISSION, SECTION_ORDER, type GuardedRoute } from "@/shared/config/access";

export function hasPermission(me: Me, permission: Permission): boolean {
  return me.permissions.includes(permission);
}

export function canOpenRoute(me: Me, route: GuardedRoute): boolean {
  return hasPermission(me, ROUTE_PERMISSION[route]);
}

/** Первый раздел из `candidates`, который открыт пользователю; `null` — прав нет ни на один. */
export function firstAllowedRoute(
  me: Me,
  candidates: readonly GuardedRoute[] = SECTION_ORDER,
): GuardedRoute | null {
  return candidates.find((route) => canOpenRoute(me, route)) ?? null;
}
