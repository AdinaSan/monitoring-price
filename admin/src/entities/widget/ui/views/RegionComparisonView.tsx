import { formatPrice } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { RegionComparisonWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { localizedName } from "../../model/labels";
import { waveCaptions } from "../../model/wave-captions";
import { ratioOf } from "../parts/chart-style";
import { HBarList } from "../parts/HBarList";
import { WidgetNote } from "../parts/KpiRow";

/** «Сравнение регионов»: стоимость корзины по общим SKU в каждом регионе. */
export function RegionComparisonView({ data }: { data: RegionComparisonWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (data.wave === null) return <WidgetNote>{t("widgets.state.wave_empty")}</WidgetNote>;
  const baskets = data.baskets.filter((item) => item.regions.length > 0);
  if (baskets.length === 0) return <WidgetNote>{t("widgets.state.no_data")}</WidgetNote>;

  const captionOf = waveCaptions(data.baskets, locale);

  return (
    <div className="flex flex-col gap-5">
      {baskets.map((basket) => {
        const costs = basket.regions.map((item) => item.cost);
        return (
          <section key={basket.wave_id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-body-strong">{captionOf(basket)}</h3>
              <span className="text-label text-text-secondary">
                {t("widgets.view.common_skus", { count: basket.common_skus })}
              </span>
            </div>
            <HBarList
              label={captionOf(basket)}
              items={basket.regions.map((item) => ({
                key: item.region.id,
                label: localizedName(item.region, locale),
                meta: t("widgets.view.skus_found", { count: item.skus_found }),
                value: item.cost === null ? "—" : formatPrice(item.cost, locale),
                ratio: ratioOf(item.cost, costs),
                tone: "chart2",
              }))}
            />
          </section>
        );
      })}
    </div>
  );
}
