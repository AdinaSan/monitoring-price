import { COMPACT_MEDIA_QUERY } from "@pm/design-system";
import { useResponsiveMode } from "./responsive-mode-context";
import { useMediaQuery } from "./use-media-query";

/**
 * `true`, если экран уже `lg` (1024px, `SIDEBAR_BREAKPOINT_PX`): телефон и планшет.
 * Для разделов с боковым меню (настройки, «Обучение»): на узком экране — «список → страница».
 * Режим `mobile` из `ResponsiveModeProvider` тоже даёт `true`, `desktop` — `false`.
 */
export function useIsCompact(): boolean {
  const mode = useResponsiveMode();
  const matches = useMediaQuery(COMPACT_MEDIA_QUERY);
  if (mode === "mobile") return true;
  if (mode === "desktop") return false;
  return matches;
}
