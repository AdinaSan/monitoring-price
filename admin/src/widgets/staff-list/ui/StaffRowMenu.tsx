import { appIcons, IconButton, ResponsiveMenu, type MenuEntry } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { OfficeUser } from "@/shared/api";

export type StaffAction = "edit" | "reset" | "status";

interface StaffRowMenuProps {
  user: OfficeUser;
  onAction: (action: StaffAction, user: OfficeUser) => void;
}

/** Действия над сотрудником: роль и регионы, сброс пароля, отключить/включить. Меню на десктопе, шторка на телефоне. */
export function StaffRowMenu({ user, onAction }: StaffRowMenuProps) {
  const { t } = useTranslation();
  const active = user.status === "active";
  const items: MenuEntry[] = [
    {
      id: "edit",
      label: t("staff.action_edit"),
      icon: appIcons.edit,
      onSelect: () => onAction("edit", user),
    },
    {
      id: "reset",
      label: t("staff.action_reset"),
      icon: appIcons.lock,
      onSelect: () => onAction("reset", user),
    },
    { type: "separator", id: "sep" },
    {
      id: "status",
      label: active ? t("staff.action_disable") : t("staff.action_enable"),
      icon: active ? appIcons.delete : appIcons.refresh,
      destructive: active,
      onSelect: () => onAction("status", user),
    },
  ];
  return (
    <ResponsiveMenu
      title={user.full_name}
      aria-label={`${t("staff.actions")}: ${user.full_name}`}
      items={items}
      align="end"
      trigger={
        <IconButton icon={appIcons.more} label={`${t("staff.actions")}: ${user.full_name}`} />
      }
    />
  );
}
