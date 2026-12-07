import { breakpointsPx, radius, sizes, typography } from "@pm/design-system";
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge знает только стандартные имена Tailwind. Регистрируем токены дизайн-системы,
 * иначе `text-button` (кегль) и `text-ink` (цвет) считались бы конфликтом и один класс терялся бы.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: Object.keys(typography),
      radius: Object.keys(radius),
      spacing: ["tap", ...Object.keys(sizes)],
      breakpoint: Object.keys(breakpointsPx),
    },
  },
});

/** Склеивает классы и разрешает конфликты утилит Tailwind (последний выигрывает). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
