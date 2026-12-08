import { Command as CommandPrimitive } from "cmdk";
import type { ComponentProps } from "react";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { cn } from "../lib/cn";

/**
 * Command (shadcn/ui на cmdk): поле поиска + список с навигацией стрелками, Enter, Home/End.
 * База для списков выбора с поиском (`ResponsiveSelect` с `searchable`, `ResponsiveMultiSelect`).
 */
export function Command({ className, ...props }: ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        "flex min-h-0 w-full flex-col overflow-hidden bg-surface-1 text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** Поле поиска с иконкой лупы: залитое `surface-2`, как остальные поля кита. */
export function CommandInput({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div
      data-slot="command-input-wrapper"
      className={cn(
        "flex min-h-control-md items-center gap-2 rounded-field border border-transparent bg-surface-2 px-3",
        "focus-within:border-ink focus-within:bg-surface-1",
      )}
    >
      <Icon icon={appIcons.search} className="shrink-0 text-text-secondary" />
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          "min-h-control-md w-full min-w-0 bg-transparent text-item text-ink outline-none placeholder:text-text-tertiary",
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function CommandList({ className, ...props }: ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn("min-h-0 overflow-y-auto overscroll-contain", className)}
      {...props}
    />
  );
}

export function CommandEmpty({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn(
        "flex flex-col items-center gap-2 px-3 py-6 text-center text-body text-text-secondary",
        className,
      )}
      {...props}
    />
  );
}

export function CommandGroup({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1",
        "[&_[cmdk-group-heading]]:text-label [&_[cmdk-group-heading]]:text-text-secondary",
        className,
      )}
      {...props}
    />
  );
}

/** Пункт: подсветка активного (стрелки/наведение) — `surface-2`, недоступный — серый. */
export function CommandItem({ className, ...props }: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "relative flex min-h-control-md cursor-pointer items-center gap-3 rounded-field px-3 py-2 text-body outline-none select-none",
        "data-[selected=true]:bg-surface-2",
        "data-[disabled=true]:cursor-default data-[disabled=true]:text-text-tertiary",
        className,
      )}
      {...props}
    />
  );
}

export function CommandSeparator({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      className={cn("my-1 h-px bg-border", className)}
      {...props}
    />
  );
}
