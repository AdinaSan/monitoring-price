import { percent } from '../../dashboard/domain/progress';
import { parseLocalDate } from '../../dashboard/domain/collection-days';
import {
  addDays,
  compareDates,
  firstOfMonth,
  formatLocalDate,
  isoWeekOf,
  type LocalDate,
  mondayOf,
  toEpochDay,
} from '../../waves/schedule/local-date';

/** Шаг столбцов статистики оператора. */
export enum StatsGroupBy {
  Day = 'day',
  Week = 'week',
  Month = 'month',
}

const DAYS_PER_WEEK = 7;

/** Итоги дня из SQL: визиты (по времени взятия) и отмеченные строки. */
export interface DayStat {
  date: string;
  visits: number;
  minutes: number;
  rows: number;
  withWarnings: number;
}

export interface Totals {
  visits: number;
  visit_minutes_total: number;
  visit_minutes_avg: number | null;
  rows_checked: number;
  rows_with_warnings: number;
  warning_share_percent: number | null;
}

export interface Bucket extends Totals {
  from: string;
  to: string;
  iso_week: number | null;
}

/** Визиты и строки по дням → одна карта «день → итоги». */
export function mergeDays(
  visits: readonly { date: string; visits: number; minutes: number }[],
  rows: readonly { date: string; rows: number; withWarnings: number }[],
): Map<string, DayStat> {
  const days = new Map<string, DayStat>();
  const day = (date: string): DayStat => {
    const existing = days.get(date);
    if (existing !== undefined) return existing;
    const created = { date, visits: 0, minutes: 0, rows: 0, withWarnings: 0 };
    days.set(date, created);
    return created;
  };
  for (const visit of visits) {
    const target = day(visit.date);
    target.visits += visit.visits;
    target.minutes += visit.minutes;
  }
  for (const row of rows) {
    const target = day(row.date);
    target.rows += row.rows;
    target.withWarnings += row.withWarnings;
  }
  return days;
}

/** Итоги по дням: минуты — целые, среднее на визит — целое. */
export function totalsOf(days: Iterable<DayStat>): Totals {
  let visits = 0;
  let minutes = 0;
  let rows = 0;
  let withWarnings = 0;
  for (const day of days) {
    visits += day.visits;
    minutes += day.minutes;
    rows += day.rows;
    withWarnings += day.withWarnings;
  }
  return {
    visits,
    visit_minutes_total: Math.round(minutes),
    visit_minutes_avg: visits === 0 ? null : Math.round(minutes / visits),
    rows_checked: rows,
    rows_with_warnings: withWarnings,
    warning_share_percent: percent(withWarnings, rows),
  };
}

/** Столбцы от `from` до `to` включительно; границы недель и месяцев обрезаются периодом. */
export function bucketsOf(
  range: { from: LocalDate; to: LocalDate },
  groupBy: StatsGroupBy,
  days: ReadonlyMap<string, DayStat>,
): Bucket[] {
  const buckets: Bucket[] = [];
  let start = range.from;
  while (compareDates(start, range.to) <= 0) {
    const natural = bucketEnd(start, groupBy);
    const end = compareDates(natural, range.to) > 0 ? range.to : natural;
    const members: DayStat[] = [];
    for (
      let offset = 0;
      offset <= toEpochDay(end) - toEpochDay(start);
      offset += 1
    ) {
      const stat = days.get(formatLocalDate(addDays(start, offset)));
      if (stat !== undefined) members.push(stat);
    }
    buckets.push({
      from: formatLocalDate(start),
      to: formatLocalDate(end),
      iso_week: groupBy === StatsGroupBy.Week ? isoWeekOf(start).week : null,
      ...totalsOf(members),
    });
    start = addDays(end, 1);
  }
  return buckets;
}

function bucketEnd(start: LocalDate, groupBy: StatsGroupBy): LocalDate {
  switch (groupBy) {
    case StatsGroupBy.Day:
      return start;
    case StatsGroupBy.Week:
      return addDays(mondayOf(start), DAYS_PER_WEEK - 1);
    case StatsGroupBy.Month:
      return addDays(firstOfMonth(start, 1), -1);
  }
}

/** Такой же по длине период прямо перед выбранным. */
export function previousRange(range: { from: LocalDate; to: LocalDate }): {
  from: LocalDate;
  to: LocalDate;
} {
  const length = toEpochDay(range.to) - toEpochDay(range.from) + 1;
  return { from: addDays(range.from, -length), to: addDays(range.from, -1) };
}

/** Месяц `YYYY-MM` → первый и последний день. */
export function monthRange(month: string): { from: LocalDate; to: LocalDate } {
  const from = parseLocalDate(`${month}-01`);
  return { from, to: addDays(firstOfMonth(from, 1), -1) };
}
