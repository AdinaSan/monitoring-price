import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";

const VARIANT = {
  /** Предупреждение о цене: жёлтая палитра `warning-surface`. */
  warning: {
    className: "bg-warning-surface text-sku-warning-fg",
    icon: appIcons.warning,
    role: "status",
  },
  /** Системные состояния и подсказки: `surface-2`. */
  info: { className: "bg-surface-2 text-ink", icon: appIcons.info, role: "status" },
  /** «Нет связи, изменения сохранятся на телефоне» — нейтральная плашка, как в макетах Mini App. */
  offline: { className: "bg-surface-2 text-ink", icon: appIcons.offline, role: "status" },
  /** Критическая ошибка (экспорт, загрузка xlsx): красная шкала. */
  error: { className: "bg-error-surface text-sku-error-fg", icon: appIcons.error, role: "alert" },
} as const satisfies Record<
  string,
  { className: string; icon: LucideIcon; role: "status" | "alert" }
>;

export type BannerVariant = keyof typeof VARIANT;

export interface BannerProps extends Omit<ComponentProps<"div">, "title"> {
  variant?: BannerVariant;
  /** Жирная первая строка. */
  title?: ReactNode;
  /** Действие под текстом — обычно `<Button variant="link">`. */
  action?: ReactNode;
  /** Своя иконка вместо иконки варианта. */
  icon?: LucideIcon;
}

/** Плашка состояния внутри экрана: всегда иконка + текст. */
export function Banner({
  variant = "info",
  title,
  action,
  icon,
  className,
  children,
  ...props
}: BannerProps) {
  const config = VARIANT[variant];
  return (
    <div
      data-slot="banner"
      data-variant={variant}
      role={config.role}
      className={cn(
        "flex items-start gap-3 rounded-card px-4 py-3 text-body",
        config.className,
        className,
      )}
      {...props}
    >
      <Icon icon={icon ?? config.icon} />
      <div className="flex min-w-0 flex-1 flex-col">
        {title ? <span className="text-body-strong">{title}</span> : null}
        {children}
        {action ? <div className="-mb-2 [&_[data-slot=button]]:text-current">{action}</div> : null}
      </div>
    </div>
  );
}
