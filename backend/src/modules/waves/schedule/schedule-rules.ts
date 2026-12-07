import { BasketFrequency } from '../../../common/enums';
import {
  addDays,
  compareDates,
  DAYS_PER_WEEK,
  firstOfMonth,
  isoWeekday,
  type LocalDate,
  mondayOf,
  toEpochDay,
} from './local-date';

/**
 * Правила расписания волн (BE-2.06, BE-2.07). Всё считается в местных датах `APP_TZ`;
 * волна стартует в 00:00 дня старта.
 *
 * - `week` — каждую неделю в день старта (пн → каждый понедельник).
 * - `two_weeks` — через неделю в день старта. Якорь — неделя последней волны корзины
 *   (непрерывный счёт недель, а не чётность ISO-номера: в 53-недельном году чётность ломается).
 *   Волн ещё не было — первая волна в ближайший день старта, дальше через 14 дней от неё.
 *   Ручная волна тоже становится якорем.
 * - `month` — первый день старта в календарном месяце (пн → первый понедельник месяца).
 */
export interface ScheduleRule {
  readonly frequency: BasketFrequency;
  /** ISO: 1 — понедельник … 7 — воскресенье. */
  readonly startWeekday: number;
}

const WEEKS_IN_TWO_WEEK_CYCLE = 2;
const PREVIOUS = -1;
const NEXT = 1;

function startInWeekOf(rule: ScheduleRule, date: LocalDate): LocalDate {
  return addDays(mondayOf(date), rule.startWeekday - 1);
}

/** Первый день старта в месяце, сдвинутом на `months` от месяца `date`. */
function firstStartInMonth(
  rule: ScheduleRule,
  date: LocalDate,
  months: number,
): LocalDate {
  const first = firstOfMonth(date, months);
  const shift =
    (rule.startWeekday - isoWeekday(first) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  return addDays(first, shift);
}

/** Неделя `date` — «не та» неделя двухнедельного цикла относительно якоря. */
function isOffCycle(date: LocalDate, anchor: LocalDate | null): boolean {
  if (anchor === null) {
    return false;
  }
  const weeks =
    (toEpochDay(mondayOf(date)) - toEpochDay(mondayOf(anchor))) / DAYS_PER_WEEK;
  return Math.abs(weeks) % WEEKS_IN_TWO_WEEK_CYCLE !== 0;
}

/**
 * Последний плановый день старта не позже `date` — «текущий период» расписания.
 * `anchor` — местная дата старта последней волны корзины (нужна только для `two_weeks`).
 */
export function latestStartOnOrBefore(
  rule: ScheduleRule,
  date: LocalDate,
  anchor: LocalDate | null,
): LocalDate {
  switch (rule.frequency) {
    case BasketFrequency.Week:
    case BasketFrequency.TwoWeeks: {
      let candidate = startInWeekOf(rule, date);
      if (compareDates(candidate, date) > 0) {
        candidate = addDays(candidate, -DAYS_PER_WEEK);
      }
      if (
        rule.frequency === BasketFrequency.TwoWeeks &&
        isOffCycle(candidate, anchor)
      ) {
        candidate = addDays(candidate, -DAYS_PER_WEEK);
      }
      return candidate;
    }
    case BasketFrequency.Month: {
      const candidate = firstStartInMonth(rule, date, 0);
      return compareDates(candidate, date) <= 0
        ? candidate
        : firstStartInMonth(rule, date, PREVIOUS);
    }
  }
}

/** Ближайший плановый день старта строго после `date` — для превью «следующая волна». */
export function firstStartAfter(
  rule: ScheduleRule,
  date: LocalDate,
  anchor: LocalDate | null,
): LocalDate {
  switch (rule.frequency) {
    case BasketFrequency.Week:
    case BasketFrequency.TwoWeeks: {
      let candidate = startInWeekOf(rule, date);
      if (compareDates(candidate, date) <= 0) {
        candidate = addDays(candidate, DAYS_PER_WEEK);
      }
      if (
        rule.frequency === BasketFrequency.TwoWeeks &&
        isOffCycle(candidate, anchor)
      ) {
        candidate = addDays(candidate, DAYS_PER_WEEK);
      }
      return candidate;
    }
    case BasketFrequency.Month: {
      const candidate = firstStartInMonth(rule, date, 0);
      return compareDates(candidate, date) > 0
        ? candidate
        : firstStartInMonth(rule, date, NEXT);
    }
  }
}
