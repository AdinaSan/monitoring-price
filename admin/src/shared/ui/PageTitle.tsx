import { cn } from "@pm/ui";
import type { ComponentProps } from "react";

/**
 * Заголовок страницы админки, один на экран. Десктоп — токен `page-title` (64/68);
 * на телефоне 64px занимает две строки по 4–5 букв, поэтому до `md` — ближайший токен `section-title` (24/30).
 * Токен `page-title-mobile` (32/36) предложен в design-review-S0 (П-3); после его появления заменить класс здесь.
 */
export function PageTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn("text-section-title text-balance break-words md:text-page-title", className)}
      {...props}
    />
  );
}
