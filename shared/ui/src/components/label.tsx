import { Label as LabelPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

/** Подпись над группой или контролом: `label` 12/16, `text-secondary`. */
export function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "text-label text-text-secondary select-none",
        "peer-disabled:text-text-tertiary group-data-[disabled=true]:text-text-tertiary",
        className,
      )}
      {...props}
    />
  );
}
