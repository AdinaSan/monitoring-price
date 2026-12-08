import { appIcons, type MenuAction, type MenuEntry } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { canOpenRoute, firstAllowedRoute, useLogout, useSession } from "@/entities/session";
import { SETTINGS_ROUTES } from "@/shared/config/access";
import { ROUTES } from "@/shared/config/routes";

/** Пункты меню аккаунта: профиль, настройки и роли (по правам), выход. Один набор для шапки и шторки. */
export function useAccountItems(): { items: MenuEntry[] } {
  const { t } = useTranslation();
  const me = useSession();
  const navigate = useNavigate();
  const logout = useLogout();

  const actions: MenuAction[] = [
    {
      id: "profile",
      label: t("sections.profile"),
      icon: appIcons.user,
      onSelect: () => void navigate(ROUTES.profile),
    },
    {
      id: "help",
      label: t("help.title"),
      icon: appIcons.help,
      onSelect: () => void navigate(ROUTES.help),
    },
  ];
  if (firstAllowedRoute(me, SETTINGS_ROUTES) !== null) {
    actions.push({
      id: "settings",
      label: t("sections.settings"),
      icon: appIcons.settings,
      onSelect: () => void navigate(ROUTES.settings),
    });
  }
  if (canOpenRoute(me, ROUTES.settingsRoles)) {
    actions.push({
      id: "roles",
      label: t("sections.settings_roles"),
      icon: appIcons.users,
      onSelect: () => void navigate(ROUTES.settingsRoles),
    });
  }
  const logoutAction: MenuAction = {
    id: "logout",
    label: t("header.logout"),
    icon: appIcons.logout,
    disabled: logout.isPending,
    onSelect: () => logout.mutate(),
  };
  return { items: [...actions, { type: "separator", id: "sep-logout" }, logoutAction] };
}
