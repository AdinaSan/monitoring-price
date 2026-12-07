import type { LucideIcon, LucideProps } from "lucide-react";
import { cn } from "../lib/cn";

/** Толщина штриха иконок дизайн-системы (README → «Иконки»). */
export const ICON_STROKE_WIDTH = 1.75;

/** Утолщённый штрих для мелких иконок 14–16px (галка в чекбоксе, иконка в теге). */
export const ICON_STROKE_WIDTH_STRONG = 2.25;

const SIZE_CLASS = {
  xs: "size-icon-xs",
  sm: "size-icon-sm",
  md: "size-icon",
  lg: "size-icon-lg",
} as const;

const TONE_CLASS = {
  inherit: "",
  primary: "text-ink",
  secondary: "text-text-secondary",
  danger: "text-brand-red",
} as const;

export type IconSize = keyof typeof SIZE_CLASS;
export type IconTone = keyof typeof TONE_CLASS;

export interface IconProps extends Omit<LucideProps, "ref" | "size"> {
  /** Иконка lucide-react, обычно из `appIcons`. */
  icon: LucideIcon;
  /** xs 14 · sm 16 · md 20 (по умолчанию) · lg 28. */
  size?: IconSize;
  /** Цвет; по умолчанию `currentColor`. `danger` — только удаление и критические ошибки. */
  tone?: IconTone;
  /** Подпись для скринридера. Без неё иконка декоративная (`aria-hidden`). */
  label?: string;
}

/** Линейная иконка 20×20, штрих 1.75, скруглённые концы, `currentColor`. */
export function Icon({
  icon: Glyph,
  size = "md",
  tone = "inherit",
  label,
  className,
  ...props
}: IconProps) {
  return (
    <Glyph
      strokeWidth={ICON_STROKE_WIDTH}
      className={cn("shrink-0", SIZE_CLASS[size], TONE_CLASS[tone], className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable={false}
      {...props}
    />
  );
}
