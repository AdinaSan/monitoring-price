import type { Locale } from "../index";
import { DECIMAL_SEPARATOR, GROUP_SEPARATOR, MINUS, PERCENT_SEPARATOR, PLUS } from "./constants";

const GROUP_PATTERN = /\B(?=(\d{3})+(?!\d))/g;

export interface SignedNumber {
  negative: boolean;
  /** Absolute value, grouped and with the locale's decimal separator. */
  text: string;
}

/** Splits a number into sign and localized absolute text; a value rounding to 0 is not negative. */
export function localizeNumber(value: number, locale: Locale, fractionDigits = 0): SignedNumber {
  const fixed = Math.abs(value).toFixed(fractionDigits);
  const [integer = "0", fraction] = fixed.split(".");
  const grouped = integer.replace(GROUP_PATTERN, GROUP_SEPARATOR[locale]);
  const text = fraction ? `${grouped}${DECIMAL_SEPARATOR[locale]}${fraction}` : grouped;
  return { negative: value < 0 && Number(fixed) !== 0, text };
}

export function formatNumber(value: number, locale: Locale, fractionDigits = 0): string {
  const { negative, text } = localizeNumber(value, locale, fractionDigits);
  return negative ? `${MINUS}${text}` : text;
}

export function withPercent(text: string, locale: Locale): string {
  return `${text}${PERCENT_SEPARATOR[locale]}%`;
}

export function signSymbol(value: number, negative: boolean): string {
  if (negative) return MINUS;
  return value > 0 ? PLUS : "";
}
