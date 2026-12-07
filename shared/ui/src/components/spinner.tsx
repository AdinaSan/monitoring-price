import { appIcons } from "../icons/app-icons";
import { Icon, type IconSize } from "../icons/icon";
import { cn } from "../lib/cn";

export interface SpinnerProps {
  /** Подпись для скринридера («Загрузка»). Без неё спиннер декоративный. */
  label?: string;
  size?: IconSize;
  className?: string;
}

/** Индикатор загрузки: вращающееся кольцо `currentColor`. */
export function Spinner({ label, size = "md", className }: SpinnerProps) {
  return (
    <Icon
      icon={appIcons.loading}
      size={size}
      label={label}
      className={cn("animate-spin motion-reduce:animate-none", className)}
    />
  );
}
