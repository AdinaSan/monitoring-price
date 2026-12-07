import type { ReactNode } from "react";
import { ResponsiveModeContext, type ResponsiveMode } from "./responsive-mode-context";

export interface ResponsiveModeProviderProps {
  mode: ResponsiveMode;
  children: ReactNode;
}

/** Принудительный режим адаптивных обёрток для поддерева. */
export function ResponsiveModeProvider({ mode, children }: ResponsiveModeProviderProps) {
  return <ResponsiveModeContext value={mode}>{children}</ResponsiveModeContext>;
}
