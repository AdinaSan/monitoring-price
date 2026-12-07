import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";
import { useFieldContext } from "./field-context";

const inputVariants = cva(
  "w-full min-w-0 text-ink placeholder:text-text-tertiary disabled:cursor-default disabled:text-text-tertiary",
  {
    variants: {
      bare: {
        // Внутри Field: рамку, фон и фокус рисует контейнер поля.
        true: "border-0 bg-transparent p-0 outline-none",
        false: [
          "min-h-control-md rounded-field border border-transparent bg-surface-2 px-3 py-2",
          "hover:bg-surface-3 focus:border-ink focus:bg-surface-1 focus:outline-none",
          "aria-invalid:border-brand-red aria-invalid:bg-surface-1",
          "disabled:bg-surface-2",
        ],
      },
      size: {
        md: "text-item",
        price: "text-price-input tnum",
      },
    },
    defaultVariants: { bare: false, size: "md" },
  },
);

export interface InputProps
  extends Omit<ComponentProps<"input">, "size">, Omit<VariantProps<typeof inputVariants>, "bare"> {}

/**
 * Залитое поле `surface-2`. Внутри `Field` становится «голым» и получает id, aria-describedby, aria-invalid.
 * Цены: `size="price"` + `inputMode="decimal"` (цифровая клавиатура).
 */
export function Input({ className, size, id, disabled, ...props }: InputProps) {
  const field = useFieldContext();
  return (
    <input
      data-slot="input"
      id={id ?? field?.controlId}
      aria-describedby={field?.describedBy}
      aria-invalid={field?.invalid ? true : undefined}
      disabled={disabled ?? field?.disabled}
      className={cn(inputVariants({ bare: field !== null, size }), className)}
      {...props}
    />
  );
}
