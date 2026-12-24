import { use } from "react";
import { canOpenRoute, SessionContext } from "@/entities/session";
import type { GuardedRoute } from "@/shared/config/access";

/** Откроется ли раздел у сотрудника. Вне входа (витрина виджетов, тесты) ссылок нет — обычный текст. */
export function useCanOpen(route: GuardedRoute): boolean {
  const me = use(SessionContext);
  return me !== null && canOpenRoute(me, route);
}
