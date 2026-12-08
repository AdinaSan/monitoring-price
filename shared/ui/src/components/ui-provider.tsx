import type { ReactNode } from "react";
import { ResponsiveModeProvider } from "../hooks/responsive-mode";
import { SelectLabelsContext, type SelectLabels } from "../responsive/select-labels";
import type { ResponsiveMode } from "../hooks/responsive-mode-context";
import { Toaster, type ToasterProps } from "./toaster";
import { TooltipProvider } from "./tooltip";

export interface UiProviderProps {
  children: ReactNode;
  /** `mobile` для Telegram Mini App (всегда шторки), `auto` для админки. */
  mode?: ResponsiveMode;
  /** Настройки тостов; `false` — не монтировать Toaster. */
  toaster?: ToasterProps | false;
  /**
   * Подписи списков выбора с поиском («Поиск», «Ничего не найдено», «Готово», «Выбрать все»…)
   * на языке интерфейса — из общего словаря `select.*`.
   */
  selectLabels?: SelectLabels;
}

/** Корневой провайдер кита: подсказки, режим адаптивных обёрток, тосты. Ставится один раз в `src/app`. */
export function UiProvider({
  children,
  mode = "auto",
  toaster = {},
  selectLabels,
}: UiProviderProps) {
  const tree = (
    <ResponsiveModeProvider mode={mode}>
      <TooltipProvider>
        {children}
        {toaster === false ? null : <Toaster {...toaster} />}
      </TooltipProvider>
    </ResponsiveModeProvider>
  );
  return selectLabels ? (
    <SelectLabelsContext value={selectLabels}>{tree}</SelectLabelsContext>
  ) : (
    tree
  );
}
