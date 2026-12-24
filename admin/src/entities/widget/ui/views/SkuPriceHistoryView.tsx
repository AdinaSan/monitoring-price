import { formatPrice } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import { CompetitorLink, SkuLink } from "@/entities/link";
import type { SkuPriceHistoryWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { DeltaTag } from "../parts/KpiRow";
import { SeriesChart } from "../parts/SeriesChart";
import { thousandsTick, weekLabels } from "../parts/chart-style";
import { SeriesLegend } from "../parts/SeriesLegend";

/** «История цены SKU»: цена по неделям в каждой сети, первая → последняя цена и изменение. */
export function SkuPriceHistoryView({ data }: { data: SkuPriceHistoryWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const series = data.series.filter((item) => item.prices.some((price) => price !== null));
  const lead = series[0];
  const money = (value: number | null) => (value === null ? "—" : formatPrice(value, locale));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="break-words text-body-strong">
          <SkuLink skuId={data.sku.id}>{data.sku.name}</SkuLink>
        </span>
        {lead ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-app-title tnum">
              {money(lead.first_price)} → {money(lead.last_price)}
            </span>
            <DeltaTag value={lead.change_percent} />
            <span className="text-label text-text-secondary">{lead.chain.name}</span>
          </div>
        ) : null}
      </div>
      <SeriesChart
        labels={weekLabels(data.weeks, locale)}
        series={series.map((item) => ({
          key: item.chain.id,
          name: item.chain.name,
          values: item.prices,
        }))}
        ariaLabel={t("widgets.view.chart_price", { sku: data.sku.name })}
        formatValue={(value) => formatPrice(value, locale)}
        formatTick={thousandsTick(locale)}
      />
      <SeriesLegend
        items={series.map((item) => ({
          key: item.chain.id,
          name: <CompetitorLink name={item.chain.name} />,
          value: money(item.last_price),
        }))}
      />
    </div>
  );
}
