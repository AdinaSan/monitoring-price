import { MOBILE_BREAKPOINT_PX } from "./generated/tokens";

/** Шаг ниже брейкпоинта, чтобы `max-width` не пересекался с `min-width` Tailwind (`md:`). */
const SUB_PIXEL_STEP = 0.02;

export const MOBILE_MEDIA_QUERY = `(max-width: ${MOBILE_BREAKPOINT_PX - SUB_PIXEL_STEP}px)`;

/**
 * Ширина, с которой разделы с боковым меню (настройки, «Обучение») показывают меню колонкой слева.
 * Совпадает с брейкпоинтом `lg` Tailwind (64rem); уже — схема телефона «список → страница».
 */
export const SIDEBAR_BREAKPOINT_PX = 1024;

export const COMPACT_MEDIA_QUERY = `(max-width: ${SIDEBAR_BREAKPOINT_PX - SUB_PIXEL_STEP}px)`;
