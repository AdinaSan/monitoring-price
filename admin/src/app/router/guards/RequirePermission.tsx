import type { Permission } from "@/shared/api";
import { Outlet } from "react-router";
import { hasPermission, useSession } from "@/entities/session";
import { NoAccessScreen } from "@/widgets/no-access";

/** Раздел только для роли с правом `permission`; остальным — экран «Нет прав доступа» (шапка остаётся). */
export function RequirePermission({ permission }: { permission: Permission }) {
  const me = useSession();
  return hasPermission(me, permission) ? <Outlet /> : <NoAccessScreen />;
}
