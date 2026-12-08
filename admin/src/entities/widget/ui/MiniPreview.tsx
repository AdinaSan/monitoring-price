import { cn } from "@pm/ui";
import type { WidgetType } from "@/shared/api";
import { WIDGET_REGISTRY } from "../model/registry";
import { BAR_TONE, seriesColor } from "./parts/chart-style";

const PERCENT = 100;
const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 84;
const LINE_PAD = 4;

/** Условные формы мини-превью (не данные): ряды линий, высоты столбцов, длины полос, клетки сетки. */
const LINES = [
  [0.1, 0.1, 0.2, 0.2, 0.3, 0.4, 0.55, 0.55, 0.7, 0.8, 0.85, 0.95],
  [0.2, 0.2, 0.2, 0.25, 0.4, 0.4, 0.5, 0.6, 0.6, 0.65, 0.75, 0.8],
  [0.0, 0.0, 0.1, 0.1, 0.1, 0.25, 0.25, 0.4, 0.45, 0.55, 0.55, 0.7],
] as const;
const BARS = [1, 0.55, 0.75, 0.3, 0.6] as const;
const HBARS = [1, 0.8, 0.65, 0.45] as const;
const GRID: readonly (readonly number[])[] = [[], [1, 2], [4, 5], [6]];
const GRID_WEEKS = 8;

function points(values: readonly number[]): string {
  const step = VIEW_WIDTH / (values.length - 1);
  return values
    .map((value, index) => {
      const y = VIEW_HEIGHT - LINE_PAD - value * (VIEW_HEIGHT - LINE_PAD * 2);
      return `${String(Math.round(index * step))},${String(Math.round(y))}`;
    })
    .join(" ");
}

/** Декоративное мини-превью карточки каталога (макет Widgets): вид графика без данных. */
export function MiniPreview({ type }: { type: WidgetType }) {
  const kind = WIDGET_REGISTRY[type].preview;
  if (kind === "line") {
    return (
      <svg
        aria-hidden
        viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(VIEW_HEIGHT)}`}
        className="block h-21 w-full"
        preserveAspectRatio="none"
      >
        {LINES.map((line, index) => (
          <polyline
            key={index}
            points={points(line)}
            fill="none"
            stroke={seriesColor(index)}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    );
  }
  if (kind === "bars") {
    return (
      <div aria-hidden className="flex h-21 items-end gap-2">
        {BARS.map((value, index) => (
          <span
            key={index}
            className={cn(
              "flex-1 rounded-t-tag",
              type === "promo_share" ? BAR_TONE.promo : BAR_TONE.chart2,
            )}
            style={{ height: `${String(value * PERCENT)}%` }}
          />
        ))}
      </div>
    );
  }
  if (kind === "hbars") {
    return (
      <div aria-hidden className="flex h-21 flex-col justify-center gap-2.5">
        {HBARS.map((value, index) => (
          <span key={index} className="h-2 rounded-tag bg-surface-2">
            <span
              className={cn("block h-2 rounded-tag", BAR_TONE.chart2)}
              style={{ width: `${String(value * PERCENT)}%` }}
            />
          </span>
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden className="flex h-21 flex-col justify-center gap-1.5">
      {GRID.map((promo, row) => (
        <div key={row} className="flex gap-1">
          {Array.from({ length: GRID_WEEKS }, (_, week) => (
            <span
              key={week}
              className={cn(
                "h-3 flex-1 rounded-tag",
                promo.includes(week) ? "bg-other-60" : "bg-surface-2",
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
