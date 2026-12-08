import { formatPercent } from "@pm/i18n";
import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { PromoEpisodes, usePromoHistory } from "@/entities/widget";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState } from "@/shared/ui";

/** Сколько последних эпизодов акций показываем в панели строки. */
const EPISODES_SHOWN = 5;
/** Период истории промо, недель (как у бэкенда по умолчанию). */
const HISTORY_WEEKS = 12;

/**
 * «Промо конкурентов» в панели «SKU / Маркет» (AD-5.01, BE-7.03): частота акций у конкурентов
 * и последние эпизоды — сеть, период, акционная и регулярная цена, скидка, механика.
 */
export function RowPromoHistory({ skuId }: { skuId: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const history = usePromoHistory({
    sku_id: skuId,
    weeks: HISTORY_WEEKS,
    page: 1,
    page_size: EPISODES_SHOWN,
  });
  if (history.isPending) return <Skeleton className="h-16 w-full rounded-card" />;
  if (history.error) {
    return <QueryErrorState error={history.error} onRetry={() => void history.refetch()} />;
  }
  const { summary, items } = history.data;
  if (items.length === 0) {
    return (
      <p className="text-body text-text-secondary">
        {t("widgets.promo_history.empty", { weeks: HISTORY_WEEKS })}
      </p>
    );
  }
  const discount = summary.average_discount_percent;
  return (
    <div className="@container flex flex-col gap-2">
      <p className="text-label text-text-secondary">
        {t("widgets.promo_history.summary", {
          weeks: HISTORY_WEEKS,
          promotions: summary.promotions,
          discount: discount === null ? "—" : formatPercent(discount, locale),
        })}
      </p>
      <PromoEpisodes items={items} />
    </div>
  );
}
