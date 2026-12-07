import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export function RadioGroup({
  className,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("flex flex-col", className)}
      {...props}
    />
  );
}

/** Радиокнопка: кольцо 22px `ink`, выбрана — кольцо с чёрной точкой. Зона нажатия расширена до 46px. */
export function RadioGroupItem({
  className,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "relative grid size-choice-mark shrink-0 cursor-pointer place-items-center rounded-pill border-2 border-ink bg-surface-1",
        "after:absolute after:-inset-3 after:content-['']",
        "focus-visible:focus-ring aria-invalid:border-brand-red",
        "disabled:cursor-default disabled:border-text-tertiary",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="size-2.5 rounded-pill bg-ink in-disabled:bg-text-tertiary"
      />
    </RadioGroupPrimitive.Item>
  );
}
