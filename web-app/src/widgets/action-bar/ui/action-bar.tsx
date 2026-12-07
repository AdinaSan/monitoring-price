import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button, Icon } from "@pm/ui";

export interface ActionBarAction {
  label: string;
  onClick: () => void;
  icon?: LucideIcon;
  disabled?: boolean;
  loading?: boolean;
}

export interface ActionBarProps {
  /** Главная pill-кнопка: одна на экран, чёрная. */
  primary: ActionBarAction;
  /** Второстепенная слева («Фото»): делит ширину пополам с главной. */
  secondary?: ActionBarAction;
  /** Строка над кнопками («Сохранено автоматически»). */
  note?: ReactNode;
}

/**
 * Нижняя панель действий Mini App: главная кнопка на всю ширину или пара «второстепенная + главная».
 * Прижата к низу, отступ снизу учитывает home indicator (`pb-safe`: safe area и отступы Telegram).
 */
export function ActionBar({ primary, secondary, note }: ActionBarProps) {
  return (
    <div
      data-slot="action-bar"
      className="sticky bottom-0 z-10 flex flex-col gap-2 border-t border-border bg-surface-1 px-4 pt-3 pb-safe"
    >
      {note}
      <div className="flex gap-2">
        {secondary ? (
          <Button
            variant="secondary"
            size="lg"
            className="flex-1"
            onClick={secondary.onClick}
            disabled={secondary.disabled}
            loading={secondary.loading}
          >
            {secondary.icon ? <Icon icon={secondary.icon} /> : null}
            {secondary.label}
          </Button>
        ) : null}
        <Button
          size="lg"
          className="flex-1"
          onClick={primary.onClick}
          disabled={primary.disabled}
          loading={primary.loading}
        >
          {primary.icon ? <Icon icon={primary.icon} /> : null}
          {primary.label}
        </Button>
      </div>
    </div>
  );
}
