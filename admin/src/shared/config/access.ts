import type { Permission } from "@/shared/api";
import { ROUTES } from "./routes";

/** Право, нужное для раздела. Страницы без записи (профиль, вход) доступны любому вошедшему. */
export const ROUTE_PERMISSION = {
  [ROUTES.dashboard]: "dashboard.view",
  [ROUTES.widgets]: "dashboard.view",
  [ROUTES.review]: "review.view",
  [ROUTES.photos]: "photos.view",
  [ROUTES.export]: "export.create",
  [ROUTES.indexes]: "indexes.view",
  [ROUTES.indexesHistoryImport]: "settings.manage",
  [ROUTES.operators]: "operators.view",
  [ROUTES.operator]: "operators.view",
  [ROUTES.settingsBaskets]: "settings.manage",
  [ROUTES.settingsBasket]: "settings.manage",
  [ROUTES.settingsBasketImport]: "settings.manage",
  [ROUTES.settingsSkus]: "settings.manage",
  [ROUTES.settingsSkusImport]: "settings.manage",
  [ROUTES.settingsCompetitors]: "settings.manage",
  [ROUTES.settingsCompetitorsImport]: "settings.manage",
  [ROUTES.settingsOurStores]: "settings.manage",
  [ROUTES.settingsRegions]: "settings.manage",
  [ROUTES.settingsLocations]: "settings.manage",
  [ROUTES.settingsSkuPricingImport]: "settings.manage",
  [ROUTES.settingsParameters]: "settings.manage",
  [ROUTES.settingsMetrics]: "settings.manage",
  [ROUTES.settingsBot]: "settings.manage",
  [ROUTES.settingsRoles]: "users.manage",
} as const satisfies Partial<Record<string, Permission>>;

export type GuardedRoute = keyof typeof ROUTE_PERMISSION;

/** Порядок, в котором ищется «первый доступный раздел» после входа и для кнопки «На главную». */
export const SECTION_ORDER: readonly GuardedRoute[] = [
  ROUTES.dashboard,
  ROUTES.review,
  ROUTES.photos,
  ROUTES.export,
  ROUTES.operators,
  ROUTES.indexes,
  ROUTES.settingsBaskets,
  ROUTES.settingsSkus,
  ROUTES.settingsCompetitors,
  ROUTES.settingsOurStores,
  ROUTES.settingsParameters,
  ROUTES.settingsMetrics,
  ROUTES.settingsBot,
  ROUTES.settingsRoles,
  ROUTES.settingsRegions,
];

/** Подразделы настроек в порядке меню; `/settings` ведёт на первый доступный. */
export const SETTINGS_ROUTES: readonly GuardedRoute[] = [
  ROUTES.settingsBaskets,
  ROUTES.settingsSkus,
  ROUTES.settingsCompetitors,
  ROUTES.settingsOurStores,
  ROUTES.settingsParameters,
  ROUTES.settingsMetrics,
  ROUTES.settingsBot,
  ROUTES.settingsRoles,
  ROUTES.settingsRegions,
];
