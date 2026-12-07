import type { OperatorStatsQuery, StatsGroupBy, WaveWeek } from "@/shared/api";
import { addDays, daysBetween, dayOfInstant, startOfMonth } from "@/shared/lib/iso-date";

export const STATS_PERIODS = ["wave", "month", "quarter", "custom"] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

export interface CustomRange {
  from: string;
  to: string;
}

/** Период длиннее этих порогов (дней) показывается столбцами по неделям, затем по месяцам. */
const DAY_BUCKETS_MAX_DAYS = 14;
const WEEK_BUCKETS_MAX_DAYS = 120;
const QUARTER_MONTHS = -2;
/** Волна — ISO-неделя: от понедельника (старт) до воскресенья. */
const WEEK_LAST_DAY_OFFSET = 6;

/** Шаг столбцов по длине периода: до двух недель — дни, до четырёх месяцев — недели (= волны), дальше — месяцы. */
export function groupByFor(from: string, to: string): StatsGroupBy {
  const days = daysBetween(from, to) + 1;
  if (days <= DAY_BUCKETS_MAX_DAYS) return "day";
  return days <= WEEK_BUCKETS_MAX_DAYS ? "week" : "month";
}

/**
 * Запрос статистики по выбору периода: «Волна» — ISO-неделя текущей волны (до сегодня), «Месяц» — с начала месяца,
 * «3 месяца» — с начала месяца двумя месяцами ранее, «Свой» — выбранные даты. `null` — период ещё не определён
 * (волны нет или свой период не выбран).
 */
export function periodQuery(
  period: StatsPeriod,
  today: string,
  wave: WaveWeek | null,
  custom: CustomRange | null,
): OperatorStatsQuery | null {
  switch (period) {
    case "wave": {
      if (!wave?.starts_at) return null;
      const from = dayOfInstant(wave.starts_at);
      const weekEnd = addDays(from, WEEK_LAST_DAY_OFFSET);
      return { from, to: weekEnd < today ? weekEnd : today < from ? from : today, group_by: "day" };
    }
    case "month":
      return { from: startOfMonth(today), to: today, group_by: "week" };
    case "quarter":
      return { from: startOfMonth(today, QUARTER_MONTHS), to: today, group_by: "month" };
    case "custom":
      return custom ? { ...custom, group_by: groupByFor(custom.from, custom.to) } : null;
  }
}
