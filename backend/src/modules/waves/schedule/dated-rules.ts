import { BasketFrequency } from '../../../common/enums';
import {
  addDays,
  compareDates,
  DAYS_PER_WEEK,
  firstOfMonth,
  type LocalDate,
  toEpochDay,
} from './local-date';

/**
 * Старты волн от выбранной даты начала (`start_date`): первая волна — в эту дату, дальше
 * повтор каждые 7 или 14 дней либо того же числа каждый месяц (31-е в коротком месяце —
 * последнее число). `once` — волна одна.
 */
export interface DatedRule {
  readonly frequency: BasketFrequency;
  readonly startDate: LocalDate;
}

const MONTHS_PER_YEAR = 12;
const LAST_DAY_SHIFT = -1;

const REPEAT_DAYS = {
  [BasketFrequency.Week]: DAYS_PER_WEEK,
  [BasketFrequency.TwoWeeks]: 2 * DAYS_PER_WEEK,
} as const;

/** Дата начала, сдвинутая на `months` месяцев с сохранением числа. */
function shiftMonths(start: LocalDate, months: number): LocalDate {
  const first = firstOfMonth(start, months);
  const last = addDays(firstOfMonth(start, months + 1), LAST_DAY_SHIFT);
  return { ...first, day: Math.min(start.day, last.day) };
}

function monthsBetween(from: LocalDate, to: LocalDate): number {
  return (to.year - from.year) * MONTHS_PER_YEAR + (to.month - from.month);
}

/** Номер последнего повтора не позже `date`; -1 — волны ещё не начинались. */
function repeatIndexAt(rule: DatedRule, date: LocalDate): number {
  if (compareDates(date, rule.startDate) < 0) {
    return -1;
  }
  switch (rule.frequency) {
    case BasketFrequency.Once:
      return 0;
    case BasketFrequency.Week:
    case BasketFrequency.TwoWeeks:
      return Math.floor(
        (toEpochDay(date) - toEpochDay(rule.startDate)) /
          REPEAT_DAYS[rule.frequency],
      );
    case BasketFrequency.Month: {
      const months = monthsBetween(rule.startDate, date);
      return compareDates(shiftMonths(rule.startDate, months), date) <= 0
        ? months
        : months - 1;
    }
  }
}

function repeatAt(rule: DatedRule, index: number): LocalDate | null {
  if (index < 0) {
    return null;
  }
  switch (rule.frequency) {
    case BasketFrequency.Once:
      return index === 0 ? rule.startDate : null;
    case BasketFrequency.Week:
    case BasketFrequency.TwoWeeks:
      return addDays(rule.startDate, index * REPEAT_DAYS[rule.frequency]);
    case BasketFrequency.Month:
      return shiftMonths(rule.startDate, index);
  }
}

/** Последний старт не позже `date`; null — первая волна ещё впереди. */
export function latestDatedStart(
  rule: DatedRule,
  date: LocalDate,
): LocalDate | null {
  return repeatAt(rule, repeatIndexAt(rule, date));
}

/** Ближайший старт строго после `date`; null — разовая волна уже была. */
export function nextDatedStart(
  rule: DatedRule,
  date: LocalDate,
): LocalDate | null {
  return repeatAt(rule, repeatIndexAt(rule, date) + 1);
}
