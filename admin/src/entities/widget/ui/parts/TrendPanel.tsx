import { formatPrice } from "@pm/i18n";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { lastValue, trendKind, type TrendSeries } from "../../model/trend-kind";
import { priceTicks, seriesColor } from "./chart-style";
import { KpiRow } from "./KpiRow";
import { ScrollList } from "./ScrollList";
import { SeriesChart } from "./SeriesChart";
import { SeriesLegend } from "./SeriesLegend";

interface TrendPanelProps {
  labels: readonly string[];
  /** Ряды цен; `link` — название ссылкой для легенды. */
  series: readonly (TrendSeries & { link: ReactNode })[];
  ariaLabel: string;
  /** Что по оси Y и в чём: «Цена, сум». */
  axisLabel: string;
}

/**
 * Цены по неделям. Один сбор — крупные числа вместо пустых осей; ряды на очень разных высотах — каждый
 * со своей шкалой; иначе общий график с легендой.
 */
export function TrendPanel({ labels, series, ariaLabel, axisLabel }: TrendPanelProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const kind = trendKind(series);
  const money = (value: number | null) => (value === null ? "—" : formatPrice(value, locale));
  const ticks = (items: readonly TrendSeries[]) =>
    priceTicks(
      items.flatMap((item) => item.values),
      locale,
      (value) => t("widgets.view.tick_thousand", { value }),
    );
  const colored = series.map((item, index) => ({ ...item, color: seriesColor(index) }));
  const legend = (items: typeof colored) =>
    items.map((item) => ({
      key: item.key,
      name: item.link,
      color: item.color,
      value: money(lastValue(item.values)),
    }));

  if (kind === "single") {
    return (
      <div className="flex grow flex-col justify-center gap-3">
        <KpiRow
          wide
          items={series.map((item) => ({
            key: item.key,
            label: item.link,
            value: money(lastValue(item.values)),
          }))}
        />
        <p className="text-label text-text-secondary">{t("charts.single_point")}</p>
      </div>
    );
  }

  if (kind === "panels") {
    return (
      <div className="flex grow flex-col gap-2">
        <span className="text-label text-text-secondary">{axisLabel}</span>
        <ScrollList label={ariaLabel}>
          <ul className="grid gap-4 @2xl:grid-cols-2">
            {colored.map((item) => (
              <li key={item.key} className="flex min-w-0 flex-col gap-1">
                <SeriesLegend items={legend([item])} />
                <SeriesChart
                  className="min-h-32"
                  labels={labels}
                  series={[item]}
                  ariaLabel={`${ariaLabel}: ${item.name}`}
                  formatValue={money}
                  formatTick={ticks([item])}
                />
              </li>
            ))}
          </ul>
        </ScrollList>
        <span className="text-label text-text-secondary">{t("widgets.view.own_scale")}</span>
      </div>
    );
  }

  return (
    <div className="flex grow flex-col gap-2">
      <span className="text-label text-text-secondary">{axisLabel}</span>
      <SeriesChart
        className="min-h-52"
        labels={labels}
        series={colored}
        ariaLabel={ariaLabel}
        formatValue={money}
        formatTick={ticks(series)}
      />
      <SeriesLegend items={legend(colored)} />
    </div>
  );
}
