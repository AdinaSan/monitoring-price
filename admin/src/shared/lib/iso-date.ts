import { DEFAULT_TIME_ZONE } from "@pm/i18n";

/** Календарные даты `YYYY-MM-DD` без часовых поясов: сдвиги и границы месяцев считаются в UTC, чтобы не «уезжал» день. */
const DAY_MS = 86_400_000;
const DATE_LENGTH = 10;
const MONTH_LENGTH = 7;

const parse = (value: string): Date => new Date(`${value.slice(0, DATE_LENGTH)}T00:00:00Z`);
const format = (date: Date): string => date.toISOString().slice(0, DATE_LENGTH);

/** Сегодня по времени сервера бизнеса (Asia/Tashkent). */
export function todayInTashkent(now: number = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE }).format(now);
}

/** День по Asia/Tashkent из момента ISO. */
export function dayOfInstant(iso: string): string {
  return todayInTashkent(Date.parse(iso));
}

export function addDays(date: string, days: number): string {
  return format(new Date(parse(date).getTime() + days * DAY_MS));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / DAY_MS);
}

/** Первый день месяца даты, смещённого на `months` месяцев. */
export function startOfMonth(date: string, months = 0): string {
  const moment = parse(date);
  return format(new Date(Date.UTC(moment.getUTCFullYear(), moment.getUTCMonth() + months, 1)));
}

/** Месяц `YYYY-MM` даты. */
export function monthOf(date: string): string {
  return date.slice(0, MONTH_LENGTH);
}

/** Сдвиг месяца `YYYY-MM` на `months`. */
export function shiftMonth(month: string, months: number): string {
  return monthOf(startOfMonth(`${month}-01`, months));
}

/** Число дней в месяце `YYYY-MM`. */
export function daysInMonth(month: string): number {
  return daysBetween(`${month}-01`, startOfMonth(`${month}-01`, 1));
}

/** Номер дня недели месяца с понедельника: 1 — Пн … 7 — Вс. */
export function isoWeekday(date: string): number {
  return parse(date).getUTCDay() || 7;
}

const WEEK_DAYS = 7;
const THURSDAY = 4;
const YEAR_LENGTH = 4;

/** Номер ISO-недели: неделя принадлежит году своего четверга. */
export function isoWeekNumber(date: string): number {
  const thursday = addDays(date, THURSDAY - isoWeekday(date));
  const newYear = `${thursday.slice(0, YEAR_LENGTH)}-01-01`;
  return Math.floor(daysBetween(newYear, thursday) / WEEK_DAYS) + 1;
}

/** 4 января всегда в первой ISO-неделе года. */
const FIRST_WEEK_DATE = "01-04";

/** Понедельник ISO-недели: `2026`, `52` → `2026-12-21`. */
export function isoWeekStart(isoYear: number, number: number): string {
  const inFirst = `${String(isoYear)}-${FIRST_WEEK_DATE}`;
  return addDays(inFirst, 1 - isoWeekday(inFirst) + (number - 1) * WEEK_DAYS);
}

/** `Date` в локальных полях → `YYYY-MM-DD` (значение выбора дат календарём). */
export function fromLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(date.getFullYear())}-${month}-${day}`;
}

/** `YYYY-MM-DD` → `Date` на локальной полуночи (для календаря выбора). */
export function toLocalDate(value: string): Date {
  const [year = 0, month = 1, day = 1] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}
