import { appIcons, IconButton, ResponsiveMenu, type MenuEntry } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { Sku } from "@/shared/api";

export type SkuAction = "edit" | "archive" | "restore";

interface SkuRowMenuProps {
  sku: Sku;
  onAction: (action: SkuAction, sku: Sku) => void;
}

/** Действия над SKU: изменить, архивировать или восстановить; меню на десктопе, шторка на телефоне. */
export function SkuRowMenu({ sku, onAction }: SkuRowMenuProps) {
  const { t } = useTranslation();
  const archived = sku.archived_at !== null;
  const label = `${t("settings_common.actions")}: ${sku.name}`;
  const items: MenuEntry[] = archived
    ? [
        {
          id: "restore",
          label: t("settings_common.restore"),
          icon: appIcons.refresh,
          onSelect: () => onAction("restore", sku),
        },
      ]
    : [
        {
          id: "edit",
          label: t("settings_common.edit"),
          icon: appIcons.edit,
          onSelect: () => onAction("edit", sku),
        },
        { type: "separator", id: "sep" },
        {
          id: "archive",
          label: t("settings_common.archive"),
          icon: appIcons.delete,
          destructive: true,
          onSelect: () => onAction("archive", sku),
        },
      ];
  return (
    <ResponsiveMenu
      title={sku.name}
      aria-label={label}
      items={items}
      align="end"
      trigger={<IconButton icon={appIcons.more} label={label} />}
    />
  );
}
