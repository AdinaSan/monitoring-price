import { cn } from "@pm/ui";
import {
  createContext,
  use,
  useId,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ResponsiveContainer, type TooltipPayloadEntry } from "recharts";

/**
 * Графики по соглашениям shadcn/ui (chart.tsx поверх recharts): `ChartContainer` задаёт серии через `config`
 * и CSS-переменные `--color-<ключ>`, а подсказка и легенда берут подписи и цвета оттуда же.
 * Цвета серий — только токены дизайн-системы (`var(--chart-1)` …).
 */
export type ChartConfig = Record<string, { label: string; color: string }>;

const ChartContext = createContext<ChartConfig | null>(null);

function useChartConfig(): ChartConfig {
  const config = use(ChartContext);
  if (!config) throw new Error("useChartConfig вызван вне ChartContainer");
  return config;
}

interface ChartContainerProps extends Omit<ComponentProps<"div">, "children"> {
  config: ChartConfig;
  children: ComponentProps<typeof ResponsiveContainer>["children"];
}

export function ChartContainer({
  config,
  className,
  style,
  children,
  ...props
}: ChartContainerProps) {
  const id = useId();
  const colors: Record<string, string> = {};
  for (const [key, item] of Object.entries(config)) colors[`--color-${key}`] = item.color;
  const vars: CSSProperties = { ...colors, ...style };
  return (
    <ChartContext value={config}>
      <div
        data-slot="chart"
        data-chart={id}
        className={cn(
          "flex w-full justify-center text-caption",
          "[&_.recharts-cartesian-axis-tick_text]:fill-text-secondary",
          "[&_.recharts-cartesian-grid_line]:stroke-border",
          "[&_.recharts-reference-line_line]:stroke-ink",
          "[&_.recharts-surface]:outline-hidden",
          className,
        )}
        style={vars}
        {...props}
      >
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </ChartContext>
  );
}

interface ChartTooltipContentProps {
  active?: boolean;
  payload?: readonly TooltipPayloadEntry[];
  label?: string | number;
  /** Подпись точки (по значению оси X). */
  labelFormatter?: (label: string | number) => ReactNode;
  /** Значение серии в строке подсказки. */
  valueFormatter?: (value: number) => ReactNode;
}

/** Подсказка: подпись точки и строки «цвет · серия · значение» по `config`. */
export function ChartTooltipContent({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter,
}: ChartTooltipContentProps) {
  const config = useChartConfig();
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="flex min-w-40 flex-col gap-1.5 rounded-field border border-border bg-surface-1 px-3 py-2 text-label">
      {label !== undefined ? (
        <p className="text-body-strong">{labelFormatter ? labelFormatter(label) : label}</p>
      ) : null}
      <ul className="flex flex-col gap-1">
        {payload.map((entry) => {
          const key = typeof entry.dataKey === "string" ? entry.dataKey : String(entry.name ?? "");
          const item = config[key];
          const { value } = entry;
          return (
            <li key={key} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-tag"
                style={{ backgroundColor: item?.color ?? entry.color }}
              />
              <span className="flex-1 text-text-secondary">{item?.label ?? key}</span>
              <span className="text-body-strong tnum">
                {typeof value === "number" && valueFormatter
                  ? valueFormatter(value)
                  : String(value ?? "")}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Легенда серий из `config`: под графиком, переносится на узком экране. */
export function ChartLegend({ className, keys }: { className?: string; keys?: readonly string[] }) {
  const config = useChartConfig();
  const shown = keys ?? Object.keys(config);
  return (
    <ul className={cn("flex flex-wrap justify-center gap-x-4 gap-y-1 text-label", className)}>
      {shown.map((key) => (
        <li key={key} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2.5 rounded-tag"
            style={{ backgroundColor: config[key]?.color }}
          />
          {config[key]?.label ?? key}
        </li>
      ))}
    </ul>
  );
}

/** Провайдер конфигурации для легенды вне `ChartContainer` (под графиком). */
export function ChartConfigProvider({
  config,
  children,
}: {
  config: ChartConfig;
  children: ReactNode;
}) {
  return <ChartContext value={config}>{children}</ChartContext>;
}
