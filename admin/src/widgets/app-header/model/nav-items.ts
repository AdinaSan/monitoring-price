import type { ParseKeys } from "i18next";
import type { Me } from "@/shared/api";
import { canOpenRoute } from "@/entities/session";
import type { GuardedRoute } from "@/shared/config/access";
import { ROUTES } from "@/shared/config/routes";

export interface NavItem {
  route: GuardedRoute;
  labelKey: ParseKeys;
}

/**
 * Основные разделы шапки (AdminHeader). Остальные настройки — в меню аккаунта, операторы — в
 * «Настройки → Роли»; кому этот раздел закрыт (менеджер), тот видит «Операторов» в шапке.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { route: ROUTES.dashboard, labelKey: "nav.dashboard" },
  { route: ROUTES.review, labelKey: "nav.review" },
  { route: ROUTES.photos, labelKey: "nav.photos" },
  { route: ROUTES.export, labelKey: "common.export" },
  { route: ROUTES.settingsBaskets, labelKey: "sections.settings_baskets" },
  { route: ROUTES.operators, labelKey: "nav.operators" },
  { route: ROUTES.indexes, labelKey: "nav.indexes" },
];

/** Разделы, доступные пользователю по `Me.permissions`. */
export function visibleNavItems(me: Me): NavItem[] {
  const operatorsInSettings = canOpenRoute(me, ROUTES.settingsRoles);
  return NAV_ITEMS.filter(
    (item) =>
      canOpenRoute(me, item.route) && !(item.route === ROUTES.operators && operatorsInSettings),
  );
}
