import { formatDate, formatDelta, formatNumber } from "@pm/i18n";
import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { CompetitorLink } from "@/entities/link";
import type { PromoEpisode } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { localizedName } from "../../model/labels";

/**
 * Эпизоды акций конкурентов (макет Widgets, «Промо конкурентов по SKU»): сеть и период, акционная
 * и регулярная цена, скидка и механика. Список-карточки: читается и на 360 px, и в узком виджете.
 */
export function PromoEpisodes({ items }: { items: readonly PromoEpisode[] }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const end = (episode: PromoEpisode) =>
    episode.ongoing
      ? episode.promo_until
        ? t("widgets.view.until", {
            date: formatDate(`${episode.promo_until}T12:00:00+05:00`, locale),
          })
        : t("widgets.view.ongoing")
      : formatDate(episode.last_week.starts_at, locale);

  return (
    <ul aria-label={t("widgets.view.col_where")} className="flex flex-col divide-y divide-border">
      {items.map((episode) => (
        <li
          key={`${episode.chain.id}-${episode.store.id}-${episode.first_week.starts_at}`}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-2 @md:grid-cols-[minmax(0,1fr)_auto_auto_minmax(0,8rem)] @md:items-center"
        >
          <span className="flex min-w-0 flex-col">
            <span className="break-words text-body-strong">
              <CompetitorLink name={episode.chain.name} />
            </span>
            <span className="text-label text-text-secondary tnum">
              {t("widgets.view.range", {
                min: formatDate(episode.first_week.starts_at, locale),
                max: end(episode),
              })}
            </span>
          </span>
          <span className="flex flex-col items-end">
            <span className="text-body-strong tnum">
              {episode.promo_price === null ? "—" : formatNumber(episode.promo_price, locale)}
            </span>
            {episode.regular_price === null ? null : (
              <s className="text-label text-text-secondary tnum">
                {formatNumber(episode.regular_price, locale)}
              </s>
            )}
          </span>
          <span className="justify-self-start @md:justify-self-end">
            {episode.discount_percent === null ? null : (
              <StatusTag status="promo" icon={false}>
                {formatDelta(-episode.discount_percent, locale, { unit: "percent" })}
              </StatusTag>
            )}
          </span>
          <span className="truncate text-body text-text-secondary @md:text-right">
            {episode.mechanic ? localizedName(episode.mechanic, locale) : (episode.note ?? "—")}
          </span>
        </li>
      ))}
    </ul>
  );
}
