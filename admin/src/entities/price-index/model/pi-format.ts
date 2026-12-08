import { formatDelta, formatNumber, formatPercent, type Locale } from "@pm/i18n";
import { EMPTY_VALUE } from "@/shared/lib/format-values";

/** PI показывается с двумя знаками после запятой (ТЗ, раздел 6); в выгрузке — точное значение. */
export const PI_DIGITS = 2;
const PERCENT = 100;
/** Отклонение и вклад — с одним и двумя знаками: вклад одного SKU обычно доли процента. */
const DEVIATION_DIGITS = 1;
const CONTRIBUTION_DIGITS = 2;
const WEIGHT_DIGITS = 1;

/** Смысл PI для покупателя: Korzinka дешевле, дороже или паритет. */
export type PiTone = "cheaper" | "pricier" | "parity";

export interface PiMeaning {
  tone: PiTone;
  /** На сколько процентов дешевле или дороже (целое); у паритета — 0. */
  percent: number;
}

/** 0,91 → «дешевле на 9%», 1,04 → «дороже на 4%»; округлилось до 0% — паритет. */
export function piMeaning(pi: number): PiMeaning {
  const percent = Math.round(Math.abs(1 - pi) * PERCENT);
  if (percent === 0) return { tone: "parity", percent: 0 };
  return { tone: pi < 1 ? "cheaper" : "pricier", percent };
}

/** Цвет значения: дешевле — зелёный (`delta-down`), дороже — красный (`delta-up`), паритет — серый. */
export const PI_TONE_CLASS: Record<PiTone, string> = {
  cheaper: "text-delta-down",
  pricier: "text-delta-up",
  parity: "text-text-secondary",
};

export function formatPi(pi: number | null, locale: Locale): string {
  return pi === null ? EMPTY_VALUE : formatNumber(pi, locale, PI_DIGITS);
}

/** Доля 0–1 → «7 %». */
export function formatShare(share: number | null, locale: Locale, digits = 0): string {
  return share === null ? EMPTY_VALUE : formatPercent(share * PERCENT, locale, digits);
}

/** Вес SKU в PI сети (0–1) → «4,1 %». */
export function formatWeight(weight: number, locale: Locale): string {
  return formatShare(weight, locale, WEIGHT_DIGITS);
}

/** Отклонение (−0,05 = на 5 % ниже) → «−5,0 %» со знаком. */
export function formatDeviation(value: number | null, locale: Locale): string {
  return value === null
    ? EMPTY_VALUE
    : formatDelta(value * PERCENT, locale, { unit: "percent", fractionDigits: DEVIATION_DIGITS });
}

/** Вклад в PI − 1 в процентных пунктах PI → «−0,36 %». */
export function formatContribution(value: number, locale: Locale): string {
  return formatDelta(value * PERCENT, locale, {
    unit: "percent",
    fractionDigits: CONTRIBUTION_DIGITS,
  });
}

/** Тон отклонения или вклада по знаку: отрицательное — мы дешевле, положительное — дороже. */
export function deviationTone(value: number | null): PiTone {
  if (value === null || value === 0) return "parity";
  return value < 0 ? "cheaper" : "pricier";
}
