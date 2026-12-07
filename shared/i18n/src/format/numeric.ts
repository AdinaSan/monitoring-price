import type { Locale } from "../index";
import {
  COUNT_TEMPLATE,
  CURRENCY_LABEL,
  DURATION_UNITS,
  MINUTES_PER_HOUR,
  NBSP,
  SECONDS_PER_MINUTE,
} from "./constants";
import { formatNumber, localizeNumber, signSymbol, withPercent } from "./number";

/** Price in sums, rounded to whole sums: `12 900 сум` · `12 900 soʻm` · `12,900 UZS`. */
export function formatPrice(amount: number, locale: Locale): string {
  return `${formatNumber(amount, locale)}${NBSP}${CURRENCY_LABEL[locale]}`;
}

/** Progress: `38 из 100` · `100 tadan 38 tasi` · `38 of 100`. */
export function formatCount(done: number, total: number, locale: Locale): string {
  return COUNT_TEMPLATE[locale]
    .replace("{done}", formatNumber(done, locale))
    .replace("{total}", formatNumber(total, locale));
}

/** Percent where 38 means 38 %. */
export function formatPercent(value: number, locale: Locale, fractionDigits = 0): string {
  return withPercent(formatNumber(value, locale, fractionDigits), locale);
}

export type DeltaUnit = "number" | "percent" | "price";

export interface DeltaOptions {
  unit?: DeltaUnit;
  fractionDigits?: number;
}

/** Change with an explicit sign: `+12`, `−5` (U+2212), `0` for zero. */
export function formatDelta(value: number, locale: Locale, options: DeltaOptions = {}): string {
  const { unit = "number", fractionDigits = 0 } = options;
  const { negative, text } = localizeNumber(value, locale, fractionDigits);
  const isZero = !negative && Number(text.replace(/\D/g, "")) === 0;
  const sign = isZero ? "" : signSymbol(value, negative);
  const body = `${sign}${text}`;
  if (unit === "percent") return withPercent(body, locale);
  if (unit === "price") return `${body}${NBSP}${CURRENCY_LABEL[locale]}`;
  return body;
}

/** Duration from seconds: `1ч 48м` · `1 soat 48 daq` · `1h 48m`. Seconds only below one minute. */
export function formatDuration(totalSeconds: number, locale: Locale): string {
  const units = DURATION_UNITS[locale];
  const seconds = Math.max(0, Math.round(totalSeconds));
  const part = (count: number, unit: string) => `${count}${units.gap}${unit}`;
  if (seconds < SECONDS_PER_MINUTE)
    return part(seconds, seconds === 0 ? units.minute : units.second);
  const totalMinutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  const parts: string[] = [];
  if (hours > 0) parts.push(part(hours, units.hour));
  if (minutes > 0) parts.push(part(minutes, units.minute));
  return parts.join(" ");
}
