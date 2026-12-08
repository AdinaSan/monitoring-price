import { formatPrice } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { SkuChainPricesWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ratioOf } from "../parts/chart-style";
import { HBarList } from "../parts/HBarList";
import { WidgetNote } from "../parts/KpiRow";

/** «Цена SKU по сетям»: средняя цена в каждой сети и на базарах, разброс по маркетам и медиана. */
export function SkuChainPricesView({ data }: { data: SkuChainPricesWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (data.wave === null) return <WidgetNote>{t("widgets.state.wave_empty")}</WidgetNote>;
  const priced = data.chains.filter((item) => item.price !== null);
  if (priced.length === 0) return <WidgetNote>{t("widgets.state.no_data")}</WidgetNote>;
  const prices = priced.map((item) => item.price);
  const money = (value: number | null) => (value === null ? "—" : formatPrice(value, locale));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-body-strong">{data.sku.name}</span>
        {data.median_price === null ? null : (
          <span className="text-label text-text-secondary tnum">
            {t("widgets.view.median", { price: money(data.median_price) })}
          </span>
        )}
      </div>
      <HBarList
        label={t("widgets.sku_chain_prices.title")}
        items={priced.map((item) => ({
          key: item.chain.id,
          label: item.chain.name,
          meta: [
            t("widgets.view.range", { min: money(item.min_price), max: money(item.max_price) }),
            item.promo_stores > 0
              ? t("widgets.view.promo_stores", { count: item.promo_stores })
              : null,
          ]
            .filter(Boolean)
            .join(" · "),
          value: money(item.price),
          ratio: ratioOf(item.price, prices),
          tone: item.chain.kind === "bazaar" ? "chart3" : "chart2",
        }))}
      />
    </div>
  );
}
