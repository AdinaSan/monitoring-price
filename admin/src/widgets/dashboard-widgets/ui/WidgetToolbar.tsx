import { appIcons, IconButton, ResponsiveMenu } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { MoveDirection } from "@/entities/widget";
import type { WidgetSize } from "@/shared/api";

interface WidgetToolbarProps {
  title: string;
  size: WidgetSize;
  sizes: readonly WidgetSize[];
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: MoveDirection) => void;
  onResize: (size: WidgetSize) => void;
  onSettings: () => void;
  onRemove: () => void;
}

/**
 * Действия с виджетом в режиме «Настроить»: выше / ниже (кнопки — и мышью, и пальцем, и с клавиатуры),
 * размер, настройки и «Убрать». Зоны нажатия 44 px.
 */
export function WidgetToolbar({
  title,
  size,
  sizes,
  isFirst,
  isLast,
  onMove,
  onResize,
  onSettings,
  onRemove,
}: WidgetToolbarProps) {
  const { t } = useTranslation();
  return (
    <div
      role="toolbar"
      aria-label={t("widgets.toolbar", { title })}
      className="flex flex-wrap items-center gap-1"
    >
      <IconButton
        icon={appIcons.chevronUp}
        label={`${t("widgets.move_up")}: ${title}`}
        disabled={isFirst}
        onClick={() => onMove("up")}
      />
      <IconButton
        icon={appIcons.chevronDown}
        label={`${t("widgets.move_down")}: ${title}`}
        disabled={isLast}
        onClick={() => onMove("down")}
      />
      <ResponsiveMenu
        title={t("widgets.size_menu")}
        aria-label={`${t("widgets.size_menu")}: ${title}`}
        align="end"
        trigger={<IconButton icon={appIcons.sort} label={`${t("widgets.size_menu")}: ${title}`} />}
        items={sizes.map((option) => ({
          id: option,
          label: t(`widgets.size.${option}`),
          icon: option === size ? appIcons.check : undefined,
          disabled: option === size,
          onSelect: () => onResize(option),
        }))}
      />
      <IconButton
        icon={appIcons.settings}
        label={`${t("widgets.settings")}: ${title}`}
        onClick={onSettings}
      />
      <IconButton
        icon={appIcons.delete}
        label={`${t("widgets.remove")}: ${title}`}
        onClick={onRemove}
      />
    </div>
  );
}
