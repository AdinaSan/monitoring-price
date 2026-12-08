import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { seriesColor } from "./chart-style";

const CHART_HEIGHT = 200;
const Y_AXIS_WIDTH = 64;
const TICK_CLASS = "text-caption fill-text-secondary";

export interface ChartSeries {
  key: string;
  name: string;
  values: readonly (number | null)[];
}

interface SeriesChartProps {
  /** Подписи оси X (недели). */
  labels: readonly string[];
  series: readonly ChartSeries[];
  /** Что на графике — для скринридера (под графиком есть легенда с последними значениями). */
  ariaLabel: string;
  formatValue: (value: number) => string;
  /** Короткая подпись оси Y (без валюты). */
  formatTick: (value: number) => string;
}

/** Линейный график по неделям (Recharts), цвета и шрифты — из токенов. */
export function SeriesChart({
  labels,
  series,
  ariaLabel,
  formatValue,
  formatTick,
}: SeriesChartProps) {
  const rows = labels.map((label, index) => {
    const row: Record<string, string | number | null> = { label };
    for (const item of series) row[item.key] = item.values[index] ?? null;
    return row;
  });
  return (
    <div role="img" aria-label={ariaLabel} className="w-full">
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <LineChart
          data={rows}
          accessibilityLayer={false}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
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
            formatter={(value) => (typeof value === "number" ? formatValue(value) : String(value))}
          />
          {series.map((item, index) => (
            <Line
              key={item.key}
              dataKey={item.key}
              name={item.name}
              stroke={seriesColor(index)}
              strokeWidth={2}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
