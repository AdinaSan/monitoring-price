import { formatDateRange } from "@pm/i18n";
import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { weekdayKey } from "@/entities/basket";
import type { Basket, NextWavePreview } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { EMPTY_VALUE, shortDate } from "@/shared/lib/format-values";
import { ArchivedTag } from "@/shared/ui";

/** Сроки: «28–30 дек» у разовой волны, «Каждую неделю · с 28 дек» у повтора, день недели — у старого расписания. */
export function FrequencyCell({ basket }: { basket: Basket }) {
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

/** Дата следующей волны (из общего ответа списка): день старта и номер; прочерк, если волны не будет или ответ ещё не пришёл. */
export function NextWaveCell({ next }: { next: NextWavePreview | undefined }) {
  const { locale } = useLocale();
  if (!next?.start_date || next.blockers.length > 0) {
    return <span className="text-text-secondary">{EMPTY_VALUE}</span>;
  }
  return (
    <span className="tnum">
      {shortDate(next.start_date, locale)} · №{next.number}
    </span>
  );
}

export function VersionCell({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const version = basket.active_version;
  if (!version) return <span className="text-text-secondary">{t("baskets.no_version")}</span>;
  return (
    <span className="tnum">
      {t("baskets.version_line", { version: version.version, count: version.items_count })}
    </span>
  );
}

/** Статус: в архиве, действует, расписание выключено или корзина ещё не готова к волнам. */
export function BasketStatus({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  if (basket.archived_at) return <ArchivedTag />;
  if (!basket.schedule || !basket.active_version) {
    return <StatusTag status="warning">{t("baskets.status_not_ready")}</StatusTag>;
  }
  return basket.schedule.is_active ? (
    <StatusTag status="checked">{t("baskets.status_active")}</StatusTag>
  ) : (
    <StatusTag status="unchecked" icon={false}>
      {t("baskets.status_inactive")}
    </StatusTag>
  );
}
