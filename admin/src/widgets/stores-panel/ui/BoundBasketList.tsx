import { marketStatusLabelKey } from "@pm/i18n";
import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { MARKET_TAG } from "@/entities/review";
import type { BoundBasket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";

/** Корзины маркета: текущая волна корзины (№, срок, идёт сбор или закрыта) и статус самого маркета в ней. */
export function BoundBasketList({ baskets }: { baskets: readonly BoundBasket[] }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col divide-y divide-border">
      {baskets.map((basket) => {
        const wave = basket.current_wave;
        return (
          <li key={basket.id} className="flex flex-col gap-1 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-body-strong break-words">{basket.name}</span>
              {wave ? (
                <StatusTag
                  status={wave.status === "active" ? "in-progress" : "unchecked"}
                  icon={false}
                >
                  {t(`baskets.wave_${wave.status}`)}
                </StatusTag>
              ) : (
                <StatusTag status="unchecked" icon={false}>
                  {t("locations.basket_no_wave")}
                </StatusTag>
              )}
            </div>
            {wave ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-label text-text-secondary">
                  {t("baskets.wave_label", { number: wave.number, year: wave.iso_year })}
                  {" · "}
                  {wavePeriod(wave.starts_at, wave.ends_at, locale)}
                </span>
                {wave.task_status ? (
                  <StatusTag status={MARKET_TAG[wave.task_status]}>
                    {t(marketStatusLabelKey(wave.task_status))}
                  </StatusTag>
                ) : (
                  <span className="text-label text-text-secondary">
                    {t("locations.basket_no_task")}
                  </span>
                )}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
