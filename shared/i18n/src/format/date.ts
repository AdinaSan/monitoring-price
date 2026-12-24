import type { Locale } from "../index";
import { DEFAULT_TIME_ZONE, EN_DASH, MONTHS_SHORT } from "./constants";

export type DateInput = Date | string | number;

/** `short` — `26 окт`; `dateTime` — `26 окт, 14:05` (24-hour clock). */
export type DateStyle = "short" | "dateTime";

interface DateParts {
  month: number;
  day: number;
  hour: string;
  minute: string;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatters.get(timeZone);
  if (cached) return cached;
  const created = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  formatters.set(timeZone, created);
  return created;
}

function toDate(input: DateInput): Date {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${String(input)}`);
  return date;
}

function partsOf(input: DateInput, timeZone: string): DateParts {
  const values: Record<string, string> = {};
  for (const part of formatterFor(timeZone).formatToParts(toDate(input))) {
    values[part.type] = part.value;
  }
  return {
    month: Number(values.month),
    day: Number(values.day),
    hour: values.hour ?? "00",
    minute: values.minute ?? "00",
  };
}

function monthName(month: number, locale: Locale): string {
  return MONTHS_SHORT[locale][month - 1] ?? "";
}

/** Day and month: `26 окт` · `26-okt` · `Oct 26`. */
function dayMonth(parts: DateParts, locale: Locale): string {
  const month = monthName(parts.month, locale);
  switch (locale) {
    case "ru":
      return `${parts.day} ${month}`;
    case "uz":
      return `${parts.day}-${month}`;
    case "en":
      return `${month} ${parts.day}`;
  }
}

/** Time of day on a 24-hour clock: `14:05`. */
export function formatTime(date: DateInput, timeZone: string = DEFAULT_TIME_ZONE): string {
  const parts = partsOf(date, timeZone);
  return `${parts.hour}:${parts.minute}`;
}

export function formatDate(
  date: DateInput,
  locale: Locale,
  style: DateStyle = "short",
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const parts = partsOf(date, timeZone);
  const base = dayMonth(parts, locale);
  return style === "short" ? base : `${base}, ${parts.hour}:${parts.minute}`;
}

/** Period for waves: `2–8 ноя` · `2–8-noy` · `Nov 2–8`; across months `28 окт – 3 ноя`. */
export function formatDateRange(
  start: DateInput,
  end: DateInput,
  locale: Locale,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const from = partsOf(start, timeZone);
  const to = partsOf(end, timeZone);
  if (from.month !== to.month) {
    return `${dayMonth(from, locale)} ${EN_DASH} ${dayMonth(to, locale)}`;
  }
  if (from.day === to.day) return dayMonth(from, locale);
  const days = `${from.day}${EN_DASH}${to.day}`;
  const month = monthName(to.month, locale);
  switch (locale) {
    case "ru":
      return `${days} ${month}`;
    case "uz":
      return `${days}-${month}`;
    case "en":
      return `${month} ${days}`;
  }
}
