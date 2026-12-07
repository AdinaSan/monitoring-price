import { appIcons, IconButton, ResponsiveMenu, type MenuEntry } from "@pm/ui";
import { useTranslation } from "react-i18next";

interface EntityMenuProps {
  /** Название записи: для заголовка шторки и подписи кнопки. */
  name: string;
  archived: boolean;
  onEdit: () => void;
  onArchive: () => void;
  onRestore: () => void;
  /** Дополнительные пункты перед архивом (например, «Города»). */
  extra?: readonly MenuEntry[];
  /** Своя подпись пункта вместо «Архивировать» (например, «Удалить»). */
  deleteLabel?: string;
  /** Пункты показываются, но недоступны (встроенные записи). */
  editDisabled?: boolean;
  archiveDisabled?: boolean;
}

/** Меню действий строки справочника: изменить, архивировать / восстановить; меню на десктопе, шторка на телефоне. */
export function EntityMenu({
  name,
  archived,
  onEdit,
  onArchive,
  onRestore,
  extra = [],
  deleteLabel,
  editDisabled = false,
  archiveDisabled = false,
}: EntityMenuProps) {
  const { t } = useTranslation();
  const label = `${t("settings_common.actions")}: ${name}`;
  const items: MenuEntry[] = archived
    ? [
        {
          id: "restore",
          label: t("settings_common.restore"),
          icon: appIcons.refresh,
          onSelect: onRestore,
        },
      ]
    : [
        ...extra,
        {
          id: "edit",
          label: t("settings_common.edit"),
          icon: appIcons.edit,
          onSelect: onEdit,
          disabled: editDisabled,
        },
        { type: "separator", id: "sep" },
        {
          id: "archive",
          label: deleteLabel ?? t("settings_common.archive"),
          icon: appIcons.delete,
          destructive: true,
          disabled: archiveDisabled,
          onSelect: onArchive,
        },
      ];
  return (
    <ResponsiveMenu
      title={name}
      aria-label={label}
      items={items}
      align="end"
      trigger={<IconButton icon={appIcons.more} label={label} />}
    />
  );
}
