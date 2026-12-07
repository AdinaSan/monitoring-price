import { MOBILE_MEDIA_QUERY } from "@pm/design-system";
import { useResponsiveMode } from "./responsive-mode-context";
import { useMediaQuery } from "./use-media-query";

/**
 * `true`, если экран уже брейкпоинта `md` (768px, токен `breakpoint-md`) или
 * режим принудительно `mobile` через `ResponsiveModeProvider`.
 * SSR-безопасно: на сервере — десктоп, на клиенте значение берётся до первой отрисовки.
 */
export function useIsMobile(): boolean {
  const mode = useResponsiveMode();
  const matches = useMediaQuery(MOBILE_MEDIA_QUERY);
  if (mode === "mobile") return true;
  if (mode === "desktop") return false;
  return matches;
}
