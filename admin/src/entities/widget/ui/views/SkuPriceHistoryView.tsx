import { formatPrice } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import { CompetitorLink, SkuLink } from "@/entities/link";
import type { SkuPriceHistoryWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { trendKind } from "../../model/trend-kind";
import { DeltaTag } from "../parts/KpiRow";
import { weekLabels } from "../parts/chart-style";
import { TrendPanel } from "../parts/TrendPanel";

/** «История цены SKU»: цена по неделям в каждой сети, первая → последняя цена и изменение. */
export function SkuPriceHistoryView({ data }: { data: SkuPriceHistoryWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const chains = data.series.filter((item) => item.prices.some((price) => price !== null));
  const series = chains.map(({ chain, prices }) => ({
    key: chain.id,
    name: chain.name,
    link: <CompetitorLink name={chain.name} />,
    values: prices,
  }));
  // За один сбор цена не меняется: «24 500 → 24 500» ничего не скажет.
  const lead = trendKind(series) === "single" ? undefined : chains[0];
  const money = (value: number | null) => (value === null ? "—" : formatPrice(value, locale));

  return (
    <div className="flex grow flex-col gap-3">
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
      <TrendPanel
        labels={weekLabels(data.weeks, locale)}
        series={series}
        ariaLabel={t("widgets.view.chart_price", { sku: data.sku.name })}
        axisLabel={t("widgets.view.axis_price")}
      />
    </div>
  );
}
