import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

/** Счётчик: серый круг `surface-3`, цифры Regular табличные (`kz-count`). */
export function CountBadge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="count-badge"
      className={cn(
        "inline-flex h-tag-min min-w-tag-min shrink-0 items-center justify-center rounded-pill bg-surface-3 px-1.5 text-label text-ink tnum",
        className,
      )}
      {...props}
    />
  );
}
