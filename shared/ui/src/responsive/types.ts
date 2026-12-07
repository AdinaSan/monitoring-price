import type { ReactElement } from "react";

/** Общие props открытия у всех адаптивных обёрток: управляемо (`open`) или нет (`defaultOpen`). */
export interface OverlayOpenProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Элемент, открывающий окно (рендерится через asChild: кнопка, ссылка). */
  trigger?: ReactElement;
}

/**
 * Radix предупреждает, если у диалога нет описания. Без описания явно снимаем `aria-describedby`;
 * с описанием не передаём ключ вовсе, чтобы Radix сам связал id.
 */
export function describedByProps(hasDescription: boolean): { "aria-describedby"?: undefined } {
  return hasDescription ? {} : { "aria-describedby": undefined };
}
