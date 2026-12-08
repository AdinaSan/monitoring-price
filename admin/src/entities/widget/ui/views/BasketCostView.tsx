import { formatPrice } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { BasketCostWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { WidgetNote } from "../parts/KpiRow";
import { SeriesChart } from "../parts/SeriesChart";
import { thousandsTick, weekLabels } from "../parts/chart-style";
import { SeriesLegend } from "../parts/SeriesLegend";

/** «Стоимость корзины»: сумма корзины по неделям периода; неделя без волны корзины — разрыв. */
export function BasketCostView({ data }: { data: BasketCostWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const baskets = data.baskets.filter((item) => item.points.some((point) => point?.cost != null));
  if (data.weeks.length === 0 || baskets.length === 0) {
    return <WidgetNote>{t("widgets.state.no_data")}</WidgetNote>;
  }
  const costs = (points: (typeof baskets)[number]["points"]) =>
    points.map((point) => point?.cost ?? null);
  const last = (values: readonly (number | null)[]) =>
    [...values].reverse().find((value) => value !== null) ?? null;

  return (
    <div className="flex flex-col gap-3">
      <SeriesChart
        labels={weekLabels(data.weeks, locale)}
        series={baskets.map((item) => ({
          key: item.basket.id,
          name: item.basket.name,
          values: costs(item.points),
        }))}
        ariaLabel={t("widgets.view.chart_basket")}
        formatValue={(value) => formatPrice(value, locale)}
        formatTick={thousandsTick(locale)}
      />
      <SeriesLegend
        items={baskets.map((item) => {
          const value = last(costs(item.points));
          return {
            key: item.basket.id,
            name: item.basket.name,
            value: value === null ? "—" : formatPrice(value, locale),
          };
        })}
      />
    </div>
  );
}
