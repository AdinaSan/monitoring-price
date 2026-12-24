import { formatPercent } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import { CompetitorLink } from "@/entities/link";
import type { PromoShareWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ratioOf } from "../parts/chart-style";
import { HBarList } from "../parts/HBarList";
import { ScrollList } from "../parts/ScrollList";

const PERCENT_DIGITS = 1;

/** «Доля промо»: сколько строк с ценой было по акции — всего и по сетям. */
export function PromoShareView({ data }: { data: PromoShareWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const percent = (value: number | null) =>
    value === null ? "—" : formatPercent(value, locale, value % 1 === 0 ? 0 : PERCENT_DIGITS);
  const shares = data.chains.map((item) => item.share_percent);

  return (
    <div className="flex grow flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-kpi tnum">{percent(data.total.share_percent)}</span>
        <span className="text-body text-text-secondary">
          {t("widgets.view.promo_total", { promo: data.total.promo_rows, rows: data.total.rows })}
        </span>
      </div>
      <ScrollList label={t("widgets.promo_share.title")}>
        <HBarList
          label={t("widgets.promo_share.title")}
          items={data.chains.map((item) => ({
            key: item.chain.id,
            label: <CompetitorLink name={item.chain.name} />,
            title: item.chain.name,
            meta: t("widgets.view.promo_total", { promo: item.promo_rows, rows: item.rows }),
            value: percent(item.share_percent),
            ratio: ratioOf(item.share_percent, shares),
            tone: "promo",
          }))}
        />
      </ScrollList>
    </div>
  );
}
