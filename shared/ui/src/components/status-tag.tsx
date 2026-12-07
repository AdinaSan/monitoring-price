import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { appIcons } from "../icons/app-icons";
import { ICON_STROKE_WIDTH_STRONG, Icon } from "../icons/icon";
import { cn } from "../lib/cn";
import { STATUS_CLASS, type StatusTagStatus } from "./status-tag-statuses";

/** Обязательные иконки: цвет всегда дублируется словом, у проверено/внимания/ошибки — ещё иконкой. */
const DEFAULT_ICON: Partial<Record<StatusTagStatus, LucideIcon>> = {
  checked: appIcons.check,
  warning: appIcons.warning,
  error: appIcons.error,
  promo: appIcons.promo,
};

export interface StatusTagProps extends ComponentProps<"span"> {
  status: StatusTagStatus;
  /** Своя иконка или `false`, чтобы убрать иконку по умолчанию. */
  icon?: LucideIcon | false;
}

/** Тег статуса: фон тон 90–95 + текст тон 30–40 той же палитры, переносится, а не обрезается. */
export function StatusTag({ status, icon, className, children, ...props }: StatusTagProps) {
  const glyph = icon === false ? undefined : (icon ?? DEFAULT_ICON[status]);
  return (
    <span
      data-slot="status-tag"
      data-status={status}
      className={cn(
        "inline-flex min-h-tag-min items-center gap-1 rounded-tag px-2 py-1 text-tag whitespace-normal",
        STATUS_CLASS[status],
        className,
      )}
      {...props}
    >
      {glyph ? <Icon icon={glyph} size="xs" strokeWidth={ICON_STROKE_WIDTH_STRONG} /> : null}
      {children}
    </span>
  );
}
