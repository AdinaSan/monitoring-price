import { Switch as SwitchPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

/**
 * Переключатель вкл/выкл (настройки, параметры системы). В дизайн-системе его не было —
 * собран из токенов: дорожка `surface-3`, включён — `ink`, бегунок `surface-1`.
 */
export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-tag-min w-control-md shrink-0 cursor-pointer items-center rounded-pill bg-surface-3 p-0.5 transition-colors",
        "after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-['']",
        "data-[state=checked]:bg-ink focus-visible:focus-ring",
        "disabled:cursor-default disabled:bg-surface-2 disabled:data-[state=checked]:bg-text-tertiary",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="block size-icon rounded-pill bg-surface-1 transition-transform data-[state=checked]:translate-x-5"
      />
    </SwitchPrimitive.Root>
  );
}
