import type { LucideIcon } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";

export interface GroupListProps extends ComponentProps<"div"> {
  /** filled — серый `surface-2` (профиль, правая панель); outline — белый с обводкой (списки-ссылки). */
  variant?: "filled" | "outline";
}

/** Сгруппированные строки с разделителями (`kz-group`). */
export function GroupList({ variant = "filled", className, ...props }: GroupListProps) {
  return (
    <div
      data-slot="group-list"
      className={cn(
        "flex flex-col overflow-hidden rounded-card",
        variant === "filled" ? "bg-surface-2" : "border border-border bg-surface-1",
        className,
      )}
      {...props}
    />
  );
}

/** Заголовок над группой («Информация», «Контакты»). */
export function GroupListTitle({ className, ...props }: ComponentProps<"h3">) {
  return (
    <h3
      data-slot="group-list-title"
      className={cn("mb-3 text-section-title", className)}
      {...props}
    />
  );
}

export interface GroupListItemProps extends Omit<ComponentProps<"div">, "title"> {
  icon?: LucideIcon;
  /** Основной текст строки. */
  title: ReactNode;
  /** Серая строка под основным текстом. */
  meta?: ReactNode;
  /** Значение справа (число, тег). */
  value?: ReactNode;
  /**
   * Кнопки действий (IconButton «изменить», «удалить»). На устройствах с мышью видны при наведении
   * и фокусе, на сенсорных — всегда.
   */
  actions?: ReactNode;
  /** Шеврон справа — строка ведёт на другой экран. */
  chevron?: boolean;
  /**
   * Отрисовать строку как дочерний элемент: `<GroupListItem asChild title="…" chevron><a href="…" /></GroupListItem>`.
   * Содержимое строки (иконка, текст, шеврон) вставляется внутрь ссылки/кнопки.
   */
  asChild?: boolean;
}

/** Строка группы ≥56px: иконка, текст с мета-строкой, значение, действия, шеврон. */
export function GroupListItem({
  icon,
  title,
  meta,
  value,
  actions,
  chevron = false,
  asChild = false,
  className,
  children,
  ...props
}: GroupListItemProps) {
  const Root = asChild ? Slot.Root : "div";
  const interactive = asChild || chevron;
  return (
    <div className="group/row relative flex items-center border-b border-border last:border-b-0">
      <Root
        data-slot="group-list-item"
        className={cn(
          "flex min-h-field min-w-0 flex-1 items-center gap-3 px-4 py-3 text-body text-ink no-underline",
          interactive && "cursor-pointer hover:bg-surface-3 focus-visible:focus-ring-inset",
          actions ? "pr-2" : null,
          className,
        )}
        {...props}
      >
        {asChild ? <Slot.Slottable>{children}</Slot.Slottable> : null}
        {icon ? <Icon icon={icon} /> : null}
        <span className="min-w-0 flex-1">
          {title}
          {meta ? <span className="block text-label text-text-secondary">{meta}</span> : null}
        </span>
        {value ? <span className="shrink-0 tnum">{value}</span> : null}
        {chevron ? <Icon icon={appIcons.chevronRight} /> : null}
      </Root>
      {actions ? (
        <div
          data-slot="group-list-item-actions"
          className={cn(
            "flex shrink-0 gap-0.5 pr-2",
            "pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:group-focus-within/row:opacity-100",
          )}
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}
