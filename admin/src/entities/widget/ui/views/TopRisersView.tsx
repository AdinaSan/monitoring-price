import { formatDelta, formatPrice } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { TopRisersWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { categoryLabel } from "../../model/labels";
import { ratioOf } from "../parts/chart-style";
import { HBarList } from "../parts/HBarList";
import { WidgetNote } from "../parts/KpiRow";

const DELTA_DIGITS = 1;

/** «Самые подорожавшие»: топ SKU по росту цены к прошлой волне или месяцу. */
export function TopRisersView({ data }: { data: TopRisersWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (data.wave === null) return <WidgetNote>{t("widgets.state.wave_empty")}</WidgetNote>;
  if (data.items.length === 0) return <WidgetNote>{t("widgets.state.no_data")}</WidgetNote>;
  const changes = data.items.map((item) => item.change_percent);
  const money = (value: number | null) => (value === null ? "—" : formatPrice(value, locale));

  return (
    <div className="flex flex-col gap-3">
      <span className="text-label text-text-secondary">{t(`widgets.compare.${data.compare}`)}</span>
      <HBarList
        label={t("widgets.top_risers.title")}
        items={data.items.map((item) => ({
          key: item.sku.id,
          label: item.sku.name,
          meta: `${categoryLabel(item.category, locale, t("widgets.view.no_category"))} · ${money(item.previous_price)} → ${money(item.current_price)}`,
          value:
            item.change_percent === null
              ? "—"
              : formatDelta(item.change_percent, locale, {
                  unit: "percent",
                  fractionDigits: DELTA_DIGITS,
                }),
          ratio: ratioOf(item.change_percent, changes),
          tone: (item.change_percent ?? 0) >= 0 ? "up" : "down",
        }))}
      />
    </div>
  );
}
