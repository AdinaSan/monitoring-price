import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useNextWave, weekdayKey } from "@/entities/basket";
import type { Basket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { EMPTY_VALUE, shortDate } from "@/shared/lib/format-values";
import { ArchivedTag } from "@/shared/ui";

/** Частота и день старта: «Еженедельно · Понедельник». */
export function FrequencyCell({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const schedule = basket.schedule;
  if (!schedule) return <span className="text-text-secondary">{t("baskets.no_schedule")}</span>;
  return (
    <span>
      {t(`baskets.freq_${schedule.frequency}`)} ·{" "}
      <span className="text-text-secondary">{t(weekdayKey(schedule.start_weekday))}</span>
    </span>
  );
}

/** Дата следующей волны по API: число недели и день старта; прочерк, если волна не создастся. */
export function NextWaveCell({ basketId }: { basketId: string }) {
  const { locale } = useLocale();
  const next = useNextWave(basketId);
  if (!next.data?.start_date || next.data.blockers.length > 0) {
    return <span className="text-text-secondary">{EMPTY_VALUE}</span>;
  }
  return (
    <span className="tnum">
      {shortDate(next.data.start_date, locale)} · №{next.data.number}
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
