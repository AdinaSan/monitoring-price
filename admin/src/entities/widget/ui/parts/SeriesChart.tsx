import { cn } from "@pm/ui";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TrendSeries } from "../../model/trend-kind";

const Y_AXIS_WIDTH = 72;
const TICK_CLASS = "text-caption fill-text-secondary";
/** Отступ подписей недель: у первой не должно быть наложения на нижнее деление оси Y. */
const X_TICK_MARGIN = 10;
const X_AXIS_HEIGHT = 34;
const DOT_RADIUS = 3;
/** Точек больше — кружки сливаются в линию, рисуем только её. */
const MAX_DOTTED_POINTS = 12;

interface SeriesChartProps {
  /** Подписи оси X (недели). */
  labels: readonly string[];
  series: readonly (TrendSeries & { color: string })[];
  /** Что на графике — для скринридера (под графиком есть легенда с последними значениями). */
  ariaLabel: string;
  formatValue: (value: number) => string;
  /** Короткая подпись оси Y; единица — в подписи над графиком. */
  formatTick: (value: number) => string;
  className?: string;
}

/** Линейный график по неделям (Recharts): растёт вместе с карточкой, цвета и шрифты — из токенов. */
export function SeriesChart({
  labels,
  series,
  ariaLabel,
  formatValue,
  formatTick,
  className,
}: SeriesChartProps) {
  const rows = labels.map((label, index) => {
    const row: Record<string, string | number | null> = { label };
    for (const item of series) row[item.key] = item.values[index] ?? null;
    return row;
  });
  const dotted = labels.length <= MAX_DOTTED_POINTS;
  return (
    <div role="img" aria-label={ariaLabel} className={cn("relative w-full grow", className)}>
      <div className="absolute inset-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={rows}
            accessibilityLayer={false}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tickMargin={X_TICK_MARGIN}
              height={X_AXIS_HEIGHT}
              tickLine={false}
              axisLine={false}
              tick={{ className: TICK_CLASS }}
            />
            <YAxis
              width={Y_AXIS_WIDTH}
              tickLine={false}
              axisLine={false}
              tick={{ className: TICK_CLASS }}
              tickFormatter={formatTick}
              domain={["auto", "auto"]}
            />
            <Tooltip
              formatter={(value) =>
                typeof value === "number" ? formatValue(value) : String(value)
              }
            />
            {series.map((item) => (
              <Line
                key={item.key}
                dataKey={item.key}
                name={item.name}
                stroke={item.color}
                strokeWidth={2}
                // Одну точку без кружка не видно: линию провести не к чему.
                dot={
                  dotted || item.values.filter((value) => value !== null).length === 1
                    ? { r: DOT_RADIUS, fill: item.color, strokeWidth: 0 }
                    : false
                }
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
