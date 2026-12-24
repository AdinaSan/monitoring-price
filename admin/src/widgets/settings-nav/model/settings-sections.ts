import { appIcons, type LucideIcon } from "@pm/ui";
import type { ParseKeys } from "i18next";
import { canOpenRoute, useSession } from "@/entities/session";
import { SETTINGS_ROUTES, type GuardedRoute } from "@/shared/config/access";
import { ROUTES } from "@/shared/config/routes";

export interface SettingsSection {
  route: GuardedRoute;
  labelKey: ParseKeys;
  icon: LucideIcon;
}

/** Описание подразделов настроек; порядок в меню задаёт `SETTINGS_ROUTES`. */
const SECTION_META: Record<string, Omit<SettingsSection, "route">> = {
  [ROUTES.settingsBaskets]: { labelKey: "sections.settings_baskets", icon: appIcons.basket },
  [ROUTES.settingsSkus]: { labelKey: "sections.settings_skus", icon: appIcons.barcode },
  [ROUTES.settingsCompetitors]: { labelKey: "sections.settings_competitors", icon: appIcons.store },
  [ROUTES.settingsOurStores]: { labelKey: "sections.settings_our_stores", icon: appIcons.home },
  [ROUTES.settingsRegions]: { labelKey: "sections.settings_regions", icon: appIcons.location },
  [ROUTES.settingsParameters]: {
    labelKey: "sections.settings_parameters",
    icon: appIcons.settings,
  },
  [ROUTES.settingsMetrics]: { labelKey: "sections.settings_metrics", icon: appIcons.formula },
  [ROUTES.settingsBot]: { labelKey: "sections.settings_bot", icon: appIcons.send },
  [ROUTES.settingsRoles]: { labelKey: "sections.settings_roles", icon: appIcons.users },
};

/** Подразделы настроек, открытые текущему пользователю по правам (Settings), в порядке меню. */
export function useSettingsSections(): SettingsSection[] {
  const me = useSession();
  return SETTINGS_ROUTES.filter((route) => canOpenRoute(me, route)).flatMap((route) => {
    const meta = SECTION_META[route];
    return meta ? [{ route, ...meta }] : [];
  });
}
