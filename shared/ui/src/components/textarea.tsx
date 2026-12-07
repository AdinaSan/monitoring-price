import type { ComponentProps } from "react";
import { cn } from "../lib/cn";
import { useFieldContext } from "./field-context";

/** Многострочное поле. Высота растёт по содержимому (`field-sizing: content`). */
export function Textarea({
  className,
  id,
  rows = 2,
  disabled,
  ...props
}: ComponentProps<"textarea">) {
  const field = useFieldContext();
  const bare = field !== null;
  return (
    <textarea
      data-slot="textarea"
      id={id ?? field?.controlId}
      rows={rows}
      aria-describedby={field?.describedBy}
      aria-invalid={field?.invalid ? true : undefined}
      disabled={disabled ?? field?.disabled}
      className={cn(
        "field-sizing-content w-full min-w-0 resize-none text-item text-ink placeholder:text-text-tertiary",
        "disabled:cursor-default disabled:text-text-tertiary",
        bare
          ? "border-0 bg-transparent p-0 outline-none"
          : [
              "min-h-control-lg rounded-field border border-transparent bg-surface-2 px-3 py-2",
              "hover:bg-surface-3 focus:border-ink focus:bg-surface-1 focus:outline-none",
              "aria-invalid:border-brand-red aria-invalid:bg-surface-1",
            ],
        className,
      )}
      {...props}
    />
  );
}
