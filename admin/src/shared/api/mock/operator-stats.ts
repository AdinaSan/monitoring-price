import type {
  OperatorCalendar,
  OperatorStats,
  OperatorStatsBucket,
  OperatorStatsTotals,
  StatsGroupBy,
} from "../types";
import { percentOf } from "./dashboard-summary";
import { addDays } from "./monitoring-rows";
import { daysBetween, isoWeekNumber, weekStart, type VisitDay } from "./monitoring-visits";

const TOP_STORES = 10;
const WEEK_DAYS = 6;
const MONTH_LENGTH = 7;

function roundedAverage(minutes: number, visits: number): number | null {
  return visits === 0 ? null : Math.round(minutes / visits);
}

function totalsOf(days: readonly VisitDay[]): OperatorStatsTotals {
  const visits = days.reduce((sum, day) => sum + day.visits, 0);
  const minutes = days.reduce((sum, day) => sum + day.minutes, 0);
  const rows = days.reduce((sum, day) => sum + day.rows, 0);
  const warnings = days.reduce((sum, day) => sum + day.warnings, 0);
  return {
    visits,
    visit_minutes_total: minutes,
    visit_minutes_avg: roundedAverage(minutes, visits),
    rows_checked: rows,
    rows_with_warnings: warnings,
    warning_share_percent: percentOf(warnings, rows),
  };
}

const within = (days: readonly VisitDay[], from: string, to: string) =>
  days.filter((day) => day.date >= from && day.date <= to);

function monthEnd(date: string): string {
  const moment = new Date(`${date.slice(0, MONTH_LENGTH)}-01T00:00:00Z`);
  moment.setUTCMonth(moment.getUTCMonth() + 1, 0);
  return moment.toISOString().slice(0, 10);
}

/** Границы столбцов периода: дни, недели (Пн–Вс) или месяцы, обрезанные границами периода. */
function bucketRanges(from: string, to: string, groupBy: StatsGroupBy) {
  const ranges: { from: string; to: string }[] = [];
  let cursor = from;
  while (cursor <= to) {
    const naturalEnd =
      groupBy === "day"
        ? cursor
        : groupBy === "week"
          ? addDays(weekStart(cursor), WEEK_DAYS)
          : monthEnd(cursor);
    const end = naturalEnd < to ? naturalEnd : to;
    ranges.push({ from: cursor, to: end });
    cursor = addDays(end, 1);
  }
  return ranges;
}

/** Статистика оператора за период, с прошлым таким же периодом и столбцами. */
export function buildStats(
  history: readonly VisitDay[],
  from: string,
  to: string,
  groupBy: StatsGroupBy,
): OperatorStats {
  const length = daysBetween(from, to) + 1;
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(from, -length);
  const current = within(history, from, to);
  const buckets = bucketRanges(from, to, groupBy).map((range): OperatorStatsBucket => ({
    ...range,
    iso_week: groupBy === "week" ? isoWeekNumber(range.from) : null,
    ...totalsOf(within(history, range.from, range.to)),
  }));
  const perStore = new Map<string, { day: VisitDay; visits: number; minutes: number }>();
  for (const day of current) {
    const known = perStore.get(day.store.id);
    perStore.set(day.store.id, {
      day,
      visits: (known?.visits ?? 0) + day.visits,
      minutes: (known?.minutes ?? 0) + day.minutes,
    });
  }
  const stores = [...perStore.values()]
    .sort((a, b) => b.visits - a.visits)
    .slice(0, TOP_STORES)
    .map((item) => ({
      store: item.day.store,
      visits: item.visits,
      visit_minutes_total: item.minutes,
    }));
  return {
    from,
    to,
    group_by: groupBy,
    totals: totalsOf(current),
    previous: {
      ...totalsOf(within(history, previousFrom, previousTo)),
      from: previousFrom,
      to: previousTo,
    },
    buckets,
    stores,
  };
}

/** Календарь визитов месяца `YYYY-MM`: только дни с работой. */
export function buildCalendar(history: readonly VisitDay[], month: string): OperatorCalendar {
  return {
    month,
    days: history
      .filter((day) => day.date.startsWith(month))
      .map((day) => ({
        date: day.date,
        visits: day.visits,
        visit_minutes_total: day.minutes,
        rows_checked: day.rows,
      })),
  };
}
