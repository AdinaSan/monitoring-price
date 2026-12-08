import { formatNumber, formatPercent } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { CompetitorPromosWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { KpiRow, WidgetNote } from "../parts/KpiRow";
import { PromoEpisodes } from "../parts/PromoEpisodes";
import { PromoGrid } from "../parts/PromoGrid";

const INTERVAL_DIGITS = 1;

/** «Промо конкурентов по SKU»: частота акций, сетка «сеть × неделя» и последние эпизоды. */
export function CompetitorPromosView({ data }: { data: CompetitorPromosWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (data.weeks.length === 0) return <WidgetNote>{t("widgets.state.no_data")}</WidgetNote>;
  const { summary } = data;
  const interval = summary.average_interval_weeks;
  const discount = summary.average_discount_percent;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="truncate text-body-strong">
          {data.sku.name} · SAP {data.sku.code}
        </span>
        <span className="text-label text-text-secondary">
          {t("widgets.view.promo_frequency", {
            promo: summary.weeks_with_promo,
            observed: summary.weeks_observed,
          })}
        </span>
      </div>
      <KpiRow
        items={[
          {
            key: "promotions",
            label: t("widgets.view.kpi_promotions", { weeks: data.weeks.length }),
            value: formatNumber(summary.promotions, locale),
          },
          {
            key: "interval",
            label: t("widgets.view.kpi_interval"),
            value:
              interval === null
                ? "—"
                : t("widgets.view.kpi_interval_value", {
                    count: formatNumber(interval, locale, interval % 1 === 0 ? 0 : INTERVAL_DIGITS),
                  }),
          },
          {
            key: "discount",
            label: t("widgets.view.kpi_discount"),
            value: discount === null ? "—" : formatPercent(discount, locale),
          },
        ]}
      />
      <PromoGrid weeks={data.weeks} rows={data.grid} />
      {data.episodes.length > 0 ? <PromoEpisodes items={data.episodes} /> : null}
      {data.episodes_total > data.episodes.length ? (
        <span className="text-label text-text-secondary">
          {t("widgets.view.episodes_more", {
            shown: data.episodes.length,
            total: data.episodes_total,
          })}
        </span>
      ) : null}
    </div>
  );
}
