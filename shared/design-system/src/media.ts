import { MOBILE_BREAKPOINT_PX } from "./generated/tokens";

/** Шаг ниже брейкпоинта, чтобы `max-width` не пересекался с `min-width` Tailwind (`md:`). */
const SUB_PIXEL_STEP = 0.02;

export const MOBILE_MEDIA_QUERY = `(max-width: ${MOBILE_BREAKPOINT_PX - SUB_PIXEL_STEP}px)`;
