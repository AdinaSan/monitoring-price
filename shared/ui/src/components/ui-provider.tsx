import type { ReactNode } from "react";
import { ResponsiveModeProvider } from "../hooks/responsive-mode";
import type { ResponsiveMode } from "../hooks/responsive-mode-context";
import { Toaster, type ToasterProps } from "./toaster";
import { TooltipProvider } from "./tooltip";

export interface UiProviderProps {
  children: ReactNode;
  /** `mobile` для Telegram Mini App (всегда шторки), `auto` для админки. */
  mode?: ResponsiveMode;
  /** Настройки тостов; `false` — не монтировать Toaster. */
  toaster?: ToasterProps | false;
}

/** Корневой провайдер кита: подсказки, режим адаптивных обёрток, тосты. Ставится один раз в `src/app`. */
export function UiProvider({ children, mode = "auto", toaster = {} }: UiProviderProps) {
  return (
    <ResponsiveModeProvider mode={mode}>
      <TooltipProvider>
        {children}
        {toaster === false ? null : <Toaster {...toaster} />}
      </TooltipProvider>
    </ResponsiveModeProvider>
  );
}
