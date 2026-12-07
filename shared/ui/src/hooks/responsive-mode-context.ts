import { createContext, useContext } from "react";

/**
 * auto — по ширине окна (брейкпоинт `md` из токенов);
 * mobile / desktop — принудительно (Telegram Mini App всегда `mobile`, тесты).
 */
export type ResponsiveMode = "auto" | "mobile" | "desktop";

export const ResponsiveModeContext = createContext<ResponsiveMode>("auto");

export function useResponsiveMode(): ResponsiveMode {
  return useContext(ResponsiveModeContext);
}
