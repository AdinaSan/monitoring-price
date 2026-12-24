import { MS_PER_DAY } from '../../../common/time/clock';

/**
 * Календарная дата без времени — в часовом поясе бизнес-логики (`APP_TZ`). Месяц 1–12.
 * Арифметика дат идёт через «день от 1970-01-01» в UTC, поэтому не зависит от пояса процесса.
 */
export interface LocalDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface IsoWeek {
  readonly isoYear: number;
  readonly week: number;
}

export const DAYS_PER_WEEK = 7;
const ISO_SUNDAY = 7;
const JS_SUNDAY = 0;
/** Неделя ISO 8601 принадлежит году, в который попадает её четверг. */
const ISO_THURSDAY = 4;
const FIRST_DAY = 1;
const MONTHS_PER_YEAR = 12;

export function toEpochDay(date: LocalDate): number {
  return Date.UTC(date.year, date.month - 1, date.day) / MS_PER_DAY;
}

export function fromEpochDay(epochDay: number): LocalDate {
  const utc = new Date(epochDay * MS_PER_DAY);
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromEpochDay(toEpochDay(date) + days);
}

/** < 0 — `a` раньше `b`, 0 — та же дата. */
export function compareDates(a: LocalDate, b: LocalDate): number {
  return toEpochDay(a) - toEpochDay(b);
}

/** День недели ISO: 1 — понедельник … 7 — воскресенье. */
export function isoWeekday(date: LocalDate): number {
  const day = new Date(toEpochDay(date) * MS_PER_DAY).getUTCDay();
  return day === JS_SUNDAY ? ISO_SUNDAY : day;
}

export function mondayOf(date: LocalDate): LocalDate {
  return addDays(date, FIRST_DAY - isoWeekday(date));
}

/** Неделя ISO 8601 и её год (на стыке лет может отличаться от календарного). */
export function isoWeekOf(date: LocalDate): IsoWeek {
  const thursday = addDays(date, ISO_THURSDAY - isoWeekday(date));
  const januaryFirst = toEpochDay({
    year: thursday.year,
    month: FIRST_DAY,
    day: FIRST_DAY,
  });
  return {
    isoYear: thursday.year,
    week: Math.floor((toEpochDay(thursday) - januaryFirst) / DAYS_PER_WEEK) + 1,
  };
}

/** Первое число месяца, сдвинутого на `months` от месяца `date`. */
export function firstOfMonth(date: LocalDate, months = 0): LocalDate {
  const index = date.year * MONTHS_PER_YEAR + (date.month - 1) + months;
  return {
    year: Math.floor(index / MONTHS_PER_YEAR),
    month: (index % MONTHS_PER_YEAR) + 1,
    day: FIRST_DAY,
  };
}

/** `YYYY-MM-DD` — для логов, аудита и API. */
export function formatLocalDate(date: LocalDate): string {
  const pad = (value: number, length: number) =>
    String(value).padStart(length, '0');
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/** Обратное к `formatLocalDate`: дата `YYYY-MM-DD` из API или базы. */
export function parseLocalDate(value: string): LocalDate {
  return fromEpochDay(Date.parse(`${value}T00:00:00Z`) / MS_PER_DAY);
}

/** Сколько дней сбора между датами включительно: 24–26 декабря — 3. */
export function daysInclusive(from: LocalDate, to: LocalDate): number {
  return toEpochDay(to) - toEpochDay(from) + 1;
}
