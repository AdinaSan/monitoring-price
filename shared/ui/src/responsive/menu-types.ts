import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface MenuAction {
  type?: "action";
  /** Стабильный ключ пункта. */
  id: string;
  label: ReactNode;
  icon?: LucideIcon;
  /** Вызывается после закрытия меню/шторки. */
  onSelect: () => void;
  /** Удаление: иконка `brand-red` (красные кнопки и текст запрещены). */
  destructive?: boolean;
  disabled?: boolean;
}

export interface MenuSeparator {
  type: "separator";
  id: string;
}

export type MenuEntry = MenuAction | MenuSeparator;

export function isMenuAction(entry: MenuEntry): entry is MenuAction {
  return entry.type !== "separator";
}
