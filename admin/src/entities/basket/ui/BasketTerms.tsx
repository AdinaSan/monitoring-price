import { formatDateRange } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { Basket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { shortDate } from "@/shared/lib/format-values";
import { weekdayKey } from "../model/weekday";

/** Сроки: «28–30 дек» у разовой волны, «Каждую неделю · с 28 дек» у повтора, день недели — у старого расписания. */
export function BasketTerms({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const schedule = basket.schedule;
  if (!schedule) return <span className="text-text-secondary">{t("baskets.no_schedule")}</span>;
  const { start_date: start, end_date: end, frequency } = schedule;
  if (frequency === "once" && start !== null && end !== null) {
    return <span className="tnum">{formatDateRange(start, end, locale)}</span>;
  }
  return (
    <span>
      {t(`baskets.freq_${frequency}`)} ·{" "}
      <span className="text-text-secondary">
        {start === null
          ? t(weekdayKey(schedule.start_weekday))
          : t("baskets.since_date", { date: shortDate(start, locale) })}
      </span>
    </span>
  );
}
