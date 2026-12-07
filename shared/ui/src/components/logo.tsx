import logoUrl from "@pm/design-system/assets/korzinka-logo.png";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export interface LogoProps extends Omit<ComponentProps<"img">, "src" | "alt"> {
  /** Альтернативный текст («Korzinka»): передаёт приложение. */
  alt: string;
}

/** Логотип «Korzinka» (файл бренда, не перерисовывать). Высота 28px в шапке. */
export function Logo({ alt, className, ...props }: LogoProps) {
  return (
    <img
      data-slot="logo"
      src={logoUrl}
      alt={alt}
      className={cn("h-7 w-auto", className)}
      {...props}
    />
  );
}
