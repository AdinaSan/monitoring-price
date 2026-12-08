import { CartesianGrid, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { useTranslation } from "react-i18next";
import { formatPi, type IndexLabels } from "@/entities/price-index";
import { useLocale } from "@/shared/i18n";
import {
  ChartConfigProvider,
  ChartContainer,
  ChartLegend,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/Chart";
import { piTicks, type TrendDatum, type TrendSeries } from "../model/trend-series";

interface TrendChartProps {
  series: readonly TrendSeries[];
  data: readonly TrendDatum[];
  labels: IndexLabels;
}

/** Паритет: PI = 1 — черта на графике. */
const PARITY = 1;
const AXIS_WIDTH = 40;
const DOT_RADIUS = 3;
const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 } as const;

/** Линии PI по сетям с чертой паритета 1,00; для скринридера — таблица значений. */
export function TrendChart({ series, data, labels }: TrendChartProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const config: ChartConfig = Object.fromEntries(
    series.map((line) => [line.key, { label: labels.chain(line.chainId), color: line.color }]),
  );
  const rows = data.map((point) => ({ label: point.label, ...point.values }));
  const pi = (value: number) => formatPi(value, locale);
  const ticks = piTicks(data);

  return (
    <ChartConfigProvider config={config}>
      <div className="flex flex-col gap-3">
        <ChartContainer
          config={config}
          className="h-60 md:h-72"
          role="img"
          aria-label={t("indexes.trend_aria")}
        >
          <LineChart data={rows} margin={CHART_MARGIN}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <YAxis
              width={AXIS_WIDTH}
              tickLine={false}
              axisLine={false}
              domain={[ticks[0] ?? "auto", ticks.at(-1) ?? "auto"]}
              ticks={ticks}
              tickFormatter={pi}
            />
            <ReferenceLine y={PARITY} strokeDasharray="4 4" />
            <Tooltip
              content={(props) => (
                <ChartTooltipContent
                  active={props.active}
                  payload={props.payload}
                  label={props.label}
                  valueFormatter={pi}
                />
              )}
            />
            {series.map((line) => (
              <Line
                key={line.key}
                dataKey={line.key}
                name={line.key}
                type="monotone"
                stroke={`var(--color-${line.key})`}
                strokeWidth={2}
                dot={{ r: DOT_RADIUS }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ChartContainer>
        <ChartLegend />
        <table className="sr-only">
          <caption>{t("indexes.trend_aria")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("indexes.col_wave")}</th>
              {series.map((line) => (
                <th key={line.key} scope="col">
                  {labels.chain(line.chainId)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((point) => (
              <tr key={point.label}>
                <th scope="row">{point.label}</th>
                {series.map((line) => (
                  <td key={line.key}>{formatPi(point.values[line.key] ?? null, locale)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartConfigProvider>
  );
}
