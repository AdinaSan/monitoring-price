import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { Icon } from "../icons/icon";
import { Button } from "./button";

export interface IconButtonProps extends Omit<ComponentProps<"button">, "children" | "aria-label"> {
  icon: LucideIcon;
  /** Обязательная подпись для скринридера и подсказки (`aria-label`). */
  label: string;
  /** ghost — иконки шапки и строк; destructive — только удаление (`brand-red`). */
  variant?: "ghost" | "secondary" | "primary" | "destructive";
  /** md — 44px (зона нажатия); sm — 32px, только в строках таблиц на десктопе. */
  size?: "md" | "sm";
  loading?: boolean;
}

/** Круглая кнопка-иконка. Подпись обязательна — кнопки без текста без неё недоступны. */
export function IconButton({
  icon,
  label,
  variant = "ghost",
  size = "md",
  ...props
}: IconButtonProps) {
  return (
    <Button
      variant={variant}
      size={size === "md" ? "icon" : "icon-sm"}
      shape="pill"
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon icon={icon} />
    </Button>
  );
}
