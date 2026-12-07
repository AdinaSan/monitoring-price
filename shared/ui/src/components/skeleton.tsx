import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

/** Заглушка загрузки: пульсирующий блок `surface-2`. Форму и размер задаёт экран. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn(
        "animate-pulse rounded-field bg-surface-2 motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
