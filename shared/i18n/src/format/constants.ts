import type { Locale } from "../index";

/** Non-breaking space: between number and unit, and inside grouped numbers (ru/uz). */
export const NBSP = " ";
/** Real minus sign (not a hyphen). */
export const MINUS = "−";
export const PLUS = "+";
export const EN_DASH = "–";

export const DEFAULT_TIME_ZONE = "Asia/Tashkent";

export const CURRENCY_LABEL: Record<Locale, string> = {
  ru: "сум",
  uz: "soʻm",
  en: "UZS",
};

export const GROUP_SEPARATOR: Record<Locale, string> = {
  ru: NBSP,
  uz: NBSP,
  en: ",",
};

export const DECIMAL_SEPARATOR: Record<Locale, string> = {
  ru: ",",
  uz: ",",
  en: ".",
};

/** Separator between a number and the percent sign. */
export const PERCENT_SEPARATOR: Record<Locale, string> = {
  ru: NBSP,
  uz: "",
  en: "",
};

/** "{done}" and "{total}" are substituted by formatCount. */
export const COUNT_TEMPLATE: Record<Locale, string> = {
  ru: "{done} из {total}",
  uz: "{total} tadan {done} tasi",
  en: "{done} of {total}",
};

/** Short month names, index 0 = January. Uzbek is Latin. */
export const MONTHS_SHORT: Record<Locale, readonly string[]> = {
  ru: ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"],
  uz: ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

export interface DurationUnits {
  hour: string;
  minute: string;
  second: string;
  /** Between the number and its unit. */
  gap: string;
}

export const DURATION_UNITS: Record<Locale, DurationUnits> = {
  ru: { hour: "ч", minute: "м", second: "с", gap: "" },
  uz: { hour: "soat", minute: "daq", second: "son", gap: " " },
  en: { hour: "h", minute: "m", second: "s", gap: "" },
};

export const SECONDS_PER_MINUTE = 60;
export const MINUTES_PER_HOUR = 60;
