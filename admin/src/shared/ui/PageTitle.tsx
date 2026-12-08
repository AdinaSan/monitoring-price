import { cn } from "@pm/ui";
import type { ComponentProps } from "react";

/**
 * Ступени заголовка по месту в иерархии (как в макетах):
 * - `page` — разделы верхнего меню (Дашборд, Проверка, Экспорт…): токен `page-title` (64/68);
 * - `sub` — страницы внутри раздела с меню слева или кнопкой «назад» (настройки, статьи «Обучения»,
 *   загрузки xlsx, каталог виджетов, профили): токен `profile-title` (48/52), как в Settings/Roles/Widgets.
 *
 * Кегль зависит от ширины колонки, а не экрана (container queries, `@container` — у `main` и у колонок
 * с боковым меню): в узкой колонке рядом с меню крупный кегль ломал заголовок на 3–5 строк.
 * Узкая колонка и телефон — `section-title` (24/30); токен `page-title-mobile` (32/36) предложен в
 * design-review-S0 (П-3), после его появления заменить нижнюю ступень здесь.
 */
const SIZE_CLASS = {
  page: "text-section-title @2xl:text-page-title",
  sub: "text-section-title @xl:text-profile-title",
} as const;

export type PageTitleSize = keyof typeof SIZE_CLASS;

export interface PageTitleProps extends ComponentProps<"h1"> {
  /** Ступень заголовка; по умолчанию — раздел верхнего меню. */
  size?: PageTitleSize;
}

/** Заголовок страницы админки, один на экран; переносится сбалансированно (`text-balance`). */
export function PageTitle({ size = "page", className, ...props }: PageTitleProps) {
  return <h1 className={cn(SIZE_CLASS[size], "text-balance break-words", className)} {...props} />;
}
