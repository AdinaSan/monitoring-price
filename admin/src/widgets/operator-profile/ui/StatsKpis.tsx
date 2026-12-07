import { formatDelta, formatDuration, formatNumber, formatPercent } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import type { OperatorStats } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { EMPTY_VALUE } from "@/shared/lib/format-values";

const SECONDS_PER_MINUTE = 60;
const PERCENT_DIGITS = 1;

interface TileProps {
  value: string;
  label: string;
  /** Подпись под значением: «+4 к прошлому периоду». */
  note: string;
}

function Tile({ value, label, note }: TileProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-card bg-surface-2 p-4">
      <span className="text-kpi break-words tnum">{value}</span>
      <span className="text-label text-text-secondary">{label}</span>
      <span className="text-caption text-text-secondary">{note}</span>
    </div>
  );
}

/** Четыре показателя периода — визиты, время, проверено SKU, доля предупреждений — с разницей к прошлому периоду. */
export function StatsKpis({ stats }: { stats: OperatorStats }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { totals, previous } = stats;
  const delta = (current: number | null, before: number | null, percent = false) => {
    if (current === null || before === null) return t("operator_profile.vs_none");
    return t("operator_profile.vs_previous", {
      delta: formatDelta(current - before, locale, {
        unit: percent ? "percent" : "number",
        fractionDigits: percent ? PERCENT_DIGITS : 0,
      }),
    });
  };
  const time = (minutes: number) => formatDuration(minutes * SECONDS_PER_MINUTE, locale);
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Tile
        value={formatNumber(totals.visits, locale)}
        label={t("operator_profile.kpi_visits")}
        note={delta(totals.visits, previous.visits)}
      />
      <Tile
        value={totals.visits === 0 ? EMPTY_VALUE : time(totals.visit_minutes_total)}
        label={t("operator_profile.kpi_time")}
        note={
          totals.visit_minutes_avg === null
            ? t("operator_profile.vs_none")
            : `${t("operator_profile.kpi_avg")}: ${time(totals.visit_minutes_avg)}`
        }
      />
      <Tile
        value={formatNumber(totals.rows_checked, locale)}
        label={t("operator_profile.kpi_checked")}
        note={delta(totals.rows_checked, previous.rows_checked)}
      />
      <Tile
        value={
          totals.warning_share_percent === null
            ? EMPTY_VALUE
            : formatPercent(totals.warning_share_percent, locale, PERCENT_DIGITS)
        }
        label={t("operator_profile.kpi_warnings")}
        note={delta(totals.warning_share_percent, previous.warning_share_percent, true)}
      />
    </div>
  );
}
