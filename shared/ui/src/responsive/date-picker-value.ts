import type { DateRange } from "react-day-picker";
import { formatDate, type AppLocale } from "../lib/locales";

/** Разделитель диапазона дат: короткое тире с неразрывными пробелами. */
const RANGE_SEPARATOR = " – ";

export type DateFormatter = (date: Date, locale: AppLocale) => string;

export const defaultDateFormatter: DateFormatter = (date, locale) => formatDate(date, locale);

export function formatSingle(
  value: Date | undefined,
  locale: AppLocale,
  format: DateFormatter,
): string | undefined {
  return value ? format(value, locale) : undefined;
}

export function formatRange(
  value: DateRange | undefined,
  locale: AppLocale,
  format: DateFormatter,
): string | undefined {
  if (!value?.from) return undefined;
  const from = format(value.from, locale);
  return value.to ? `${from}${RANGE_SEPARATOR}${format(value.to, locale)}` : from;
}

/** Диапазон выбран полностью — можно закрывать окно. */
export function isCompleteRange(value: DateRange | undefined): boolean {
  return Boolean(value?.from && value.to);
}
