import type { ParseKeys } from "i18next";
import type { Me } from "@/shared/api";
import { canOpenRoute } from "@/entities/session";
import type { GuardedRoute } from "@/shared/config/access";
import { ROUTES } from "@/shared/config/routes";

export interface NavItem {
  route: GuardedRoute;
  labelKey: ParseKeys;
  /** Раздел следующего этапа: рядом с названием метка «этап 3». */
  stage?: boolean;
}

/** Основные разделы шапки (AdminHeader). Настройки и роли — в меню аккаунта. */
export const NAV_ITEMS: readonly NavItem[] = [
  { route: ROUTES.dashboard, labelKey: "nav.dashboard" },
  { route: ROUTES.review, labelKey: "nav.review" },
  { route: ROUTES.photos, labelKey: "nav.photos" },
  { route: ROUTES.export, labelKey: "common.export" },
  { route: ROUTES.operators, labelKey: "nav.operators" },
  { route: ROUTES.indexes, labelKey: "nav.indexes", stage: true },
];

/** Разделы, доступные пользователю по `Me.permissions`. */
export function visibleNavItems(me: Me): NavItem[] {
  return NAV_ITEMS.filter((item) => canOpenRoute(me, item.route));
}
