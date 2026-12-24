import { useTranslation } from "react-i18next";
import { BasketLink } from "@/entities/link";
import type { BasketCostWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { weekLabels } from "../parts/chart-style";
import { TrendPanel } from "../parts/TrendPanel";

/** «Стоимость корзины»: сумма корзины по неделям периода; неделя без волны корзины — разрыв. */
export function BasketCostView({ data }: { data: BasketCostWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const baskets = data.baskets.filter((item) => item.points.some((point) => point?.cost != null));
  return (
    <TrendPanel
      labels={weekLabels(data.weeks, locale)}
      series={baskets.map(({ basket, points }) => ({
        key: basket.id,
        name: basket.name,
        link: <BasketLink basketId={basket.id}>{basket.name}</BasketLink>,
        values: points.map((point) => point?.cost ?? null),
      }))}
      ariaLabel={t("widgets.view.chart_basket")}
      axisLabel={t("widgets.view.axis_cost")}
    />
  );
}
