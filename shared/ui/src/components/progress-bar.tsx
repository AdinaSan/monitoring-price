import { Progress as ProgressPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const PERCENT = 100;

export interface ProgressBarProps {
  value: number;
  max?: number;
  /** Текст над полосой («38 из 100»): форматирует приложение по языку. */
  label?: ReactNode;
  /** Подпись для скринридера, если `label` не текст. */
  "aria-label"?: string;
  className?: string;
}

/** Тонкая чёрная полоса 4px на треке `surface-2` и текст над ней. */
export function ProgressBar({
  value,
  max = PERCENT,
  label,
  className,
  "aria-label": ariaLabel,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : PERCENT;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = (clamped / safeMax) * PERCENT;
  return (
    <div data-slot="progress-bar" className={cn("flex flex-col gap-1.5", className)}>
      {label ? <span className="text-body text-text-secondary tnum">{label}</span> : null}
      <ProgressPrimitive.Root
        value={clamped}
        max={safeMax}
        aria-label={ariaLabel}
        className="relative h-progress w-full overflow-hidden rounded-pill bg-surface-2"
      >
        <ProgressPrimitive.Indicator
          className="h-full w-full rounded-pill bg-ink transition-transform"
          style={{ transform: `translateX(-${PERCENT - percent}%)` }}
        />
      </ProgressPrimitive.Root>
    </div>
  );
}
