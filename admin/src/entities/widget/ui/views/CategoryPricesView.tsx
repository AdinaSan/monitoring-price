import { formatDelta } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { CategoryPricesWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { categoryLabel } from "../../model/labels";
import { ratioOf } from "../parts/chart-style";
import { HBarList } from "../parts/HBarList";
import { WidgetNote } from "../parts/KpiRow";

const DELTA_DIGITS = 1;

/** «Цены по категориям»: средний рост цен категории, сколько SKU подорожало и подешевело. */
export function CategoryPricesView({ data }: { data: CategoryPricesWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (data.wave === null) return <WidgetNote>{t("widgets.state.wave_empty")}</WidgetNote>;
  if (data.categories.length === 0) return <WidgetNote>{t("widgets.state.no_data")}</WidgetNote>;
  const changes = data.categories.map((item) => item.change_percent);

  return (
    <div className="flex flex-col gap-3">
      <span className="text-label text-text-secondary">{t(`widgets.compare.${data.compare}`)}</span>
      <HBarList
        label={t("widgets.category_prices.title")}
        items={data.categories.map((item) => ({
          key: item.category?.id ?? "none",
          label: categoryLabel(item.category, locale, t("widgets.view.no_category")),
          meta: t("widgets.view.rising_falling", { rising: item.rising, falling: item.falling }),
          value:
            item.change_percent === null
              ? "—"
              : formatDelta(item.change_percent, locale, {
                  unit: "percent",
                  fractionDigits: DELTA_DIGITS,
                }),
          ratio: ratioOf(item.change_percent, changes),
          tone: (item.change_percent ?? 0) >= 0 ? "chart1" : "chart3",
        }))}
      />
    </div>
  );
}
