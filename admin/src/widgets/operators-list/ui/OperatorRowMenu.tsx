import { appIcons, IconButton, ResponsiveMenu, type MenuEntry } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { availableActions, useCanManageOperators, type OperatorAction } from "@/entities/operator";
import type { OperatorListItem } from "@/shared/api";

export type OperatorMenuAction = OperatorAction | "open" | "edit";

interface OperatorRowMenuProps {
  operator: OperatorListItem;
  onAction: (action: OperatorMenuAction, operator: OperatorListItem) => void;
}

const ACTION_ICON = {
  reissue: appIcons.refresh,
  revoke_link: appIcons.close,
  unlink: appIcons.delete,
  restore: appIcons.undo,
} as const satisfies Record<OperatorAction, (typeof appIcons)[keyof typeof appIcons]>;

/**
 * Действия над оператором: доступ и журнал (всем, у кого есть просмотр), а при `operators.manage` —
 * перевыпуск и отзыв ссылки, отвязка, восстановление по состоянию. Меню на десктопе, шторка на телефоне.
 */
export function OperatorRowMenu({ operator, onAction }: OperatorRowMenuProps) {
  const { t } = useTranslation();
  const canManage = useCanManageOperators();
  const label = `${t("operators.actions")}: ${operator.full_name}`;
  const manage: MenuEntry[] = canManage
    ? availableActions(operator).map((action) => ({
        id: action,
        label: t(`operators.action_${action}`),
        icon: ACTION_ICON[action],
        destructive: action === "unlink",
        onSelect: () => onAction(action, operator),
      }))
    : [];
  const items: MenuEntry[] = [
    {
      id: "open",
      label: t("operators.action_open"),
      icon: appIcons.show,
      onSelect: () => onAction("open", operator),
    },
    ...(canManage
      ? [
          {
            id: "edit",
            label: t("operators.action_edit"),
            icon: appIcons.edit,
            onSelect: () => onAction("edit", operator),
          },
        ]
      : []),
    ...(manage.length > 0 ? [{ type: "separator" as const, id: "sep" }, ...manage] : []),
  ];
  return (
    <ResponsiveMenu
      title={operator.full_name}
      aria-label={label}
      items={items}
      align="end"
      trigger={<IconButton icon={appIcons.more} label={label} />}
    />
  );
}
