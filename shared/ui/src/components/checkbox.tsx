import { Checkbox as CheckboxPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { appIcons } from "../icons/app-icons";
import { ICON_STROKE_WIDTH_STRONG, Icon } from "../icons/icon";
import { cn } from "../lib/cn";

/**
 * Чекбокс: квадрат 22px с обводкой `ink`, отмечен — чёрный с белой галкой.
 * Видимый размер 22px, зона нажатия расширена псевдоэлементом до 46px.
 */
export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative grid size-choice-mark shrink-0 cursor-pointer place-items-center rounded-tag border-2 border-ink bg-surface-1 text-on-ink",
        "after:absolute after:-inset-3 after:content-['']",
        "data-[state=checked]:bg-ink data-[state=indeterminate]:bg-ink",
        "focus-visible:focus-ring aria-invalid:border-brand-red",
        "disabled:cursor-default disabled:border-text-tertiary disabled:data-[state=checked]:bg-text-tertiary",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-items-center"
      >
        {props.checked === "indeterminate" ? (
          <Icon icon={appIcons.remove} size="sm" strokeWidth={ICON_STROKE_WIDTH_STRONG} />
        ) : (
          <Icon icon={appIcons.check} size="sm" strokeWidth={ICON_STROKE_WIDTH_STRONG} />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
