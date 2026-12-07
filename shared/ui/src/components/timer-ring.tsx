import { cn } from "../lib/cn";

/** Геометрия кольца в единицах viewBox (масштабируется до `tap-min` 44px). */
const VIEWBOX = 44;
const STROKE = 3;
const RADIUS = (VIEWBOX - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = VIEWBOX / 2;

export interface TimerRingProps {
  /** Доля оставшегося времени 0…1 (остаток из 3 часов блокировки). */
  value: number;
  /** Подпись в центре: «2ч», «55м» — форматирует приложение. */
  label: string;
  /** Последние минуты до автоосвобождения: дуга `brand-red`. */
  warn?: boolean;
  /** Полная подпись для скринридера («Осталось 2 часа»). */
  "aria-label": string;
  className?: string;
}

/** Круговой индикатор времени 44px: трек `surface-3`, дуга `ink`, подпись в центре. */
export function TimerRing({
  value,
  label,
  warn = false,
  className,
  "aria-label": ariaLabel,
}: TimerRingProps) {
  const fraction = Math.min(Math.max(value, 0), 1);
  return (
    <span
      data-slot="timer-ring"
      role="img"
      aria-label={ariaLabel}
      className={cn("relative inline-grid size-tap shrink-0 place-items-center", className)}
    >
      <svg
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        aria-hidden
        className="absolute inset-0 size-full -rotate-90"
      >
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          className="stroke-surface-3"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${fraction * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          className={cn("transition-[stroke-dasharray]", warn ? "stroke-brand-red" : "stroke-ink")}
        />
      </svg>
      <span aria-hidden className="relative text-tag tnum">
        {label}
      </span>
    </span>
  );
}
