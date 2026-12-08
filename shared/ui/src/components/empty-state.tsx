import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";

const TONE_CLASS = {
  neutral: "bg-surface-2 text-ink",
  success: "bg-status-approved-bg text-status-approved-fg",
  warning: "bg-sku-warning-bg text-sku-warning-fg",
  error: "bg-sku-error-bg text-sku-error-fg",
} as const;

export interface EmptyStateProps extends Omit<ComponentProps<"div">, "title"> {
  icon?: LucideIcon;
  /** Цвет круга с иконкой. */
  tone?: keyof typeof TONE_CLASS;
  title: ReactNode;
  description?: ReactNode;
  /** Кнопки: главная pill + ссылка (`Button variant="link"`). */
  actions?: ReactNode;
}

/**
 * Пустое и системное состояние: круг 64px с иконкой, заголовок `section-title`,
 * текст `text-secondary`, действия. «Ничего не найдено», «Нет заданий», «Нет доступа».
 */
export function EmptyState({
  icon = appIcons.empty,
  tone = "neutral",
  title,
  description,
  actions,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn("flex flex-col items-center gap-3 px-4 py-12 text-center", className)}
      {...props}
    >
      <span
        className={cn("grid size-empty-icon place-items-center rounded-pill", TONE_CLASS[tone])}
      >
        <Icon icon={icon} size="lg" />
      </span>
      <h2 className="max-w-modal text-section-title">{title}</h2>
      {description ? (
        <p className="max-w-modal text-item text-text-secondary">{description}</p>
      ) : null}
      {actions ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">{actions}</div>
      ) : null}
    </div>
  );
}
