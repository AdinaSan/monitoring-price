import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export interface SegmentOption<V extends string = string> {
  value: V;
  label: ReactNode;
  /** Серое число после подписи («Внимание 3»). */
  count?: ReactNode;
  disabled?: boolean;
}

export interface SegmentProps<V extends string> {
  options: readonly SegmentOption<V>[];
  value: V;
  onValueChange: (value: V) => void;
  /** Подпись группы для скринридера. */
  "aria-label": string;
  /** inline — по ширине содержимого; block — на всю ширину; grid — сетка 2×2 для четырёх сегментов на 390px. */
  layout?: "inline" | "block" | "grid";
  disabled?: boolean;
  className?: string;
}

const LAYOUT_CLASS = {
  inline: "inline-flex flex-wrap",
  block: "flex [&>*]:flex-1",
  grid: "grid grid-cols-2",
} as const;

/**
 * Сегмент: серая дорожка `surface-2`, активный — белая плашка с текстом `ink`.
 * Подписи переносятся, а не обрезаются. Не больше 4 сегментов. Выбор нельзя снять повторным нажатием.
 */
export function Segment<V extends string>({
  options,
  value,
  onValueChange,
  layout = "inline",
  disabled,
  className,
  "aria-label": ariaLabel,
}: SegmentProps<V>) {
  const handleChange = (next: string) => {
    const option = options.find((item) => item.value === next);
    if (option) onValueChange(option.value);
  };
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      data-slot="segment"
      value={value}
      onValueChange={handleChange}
      aria-label={ariaLabel}
      disabled={disabled}
      className={cn("gap-0.5 rounded-field bg-surface-2 p-1", LAYOUT_CLASS[layout], className)}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            "min-h-control-sm cursor-pointer rounded-tag px-3 py-2 text-center text-body-strong text-text-secondary",
            "hover:text-ink focus-visible:focus-ring",
            "data-[state=on]:bg-surface-1 data-[state=on]:text-ink",
            "disabled:cursor-default disabled:text-text-tertiary",
          )}
        >
          {option.label}
          {option.count !== undefined ? (
            <span className="ml-1 font-normal text-text-secondary tnum">{option.count}</span>
          ) : null}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}
