import {
  formatDate,
  formatDateRange,
  formatNumber,
  formatPrice,
  formatPercent,
  type Locale,
} from "@pm/i18n";

/** Значение, которого нет: прочерк. */
export const EMPTY_VALUE = "—";

/** Дата `YYYY-MM-DD` или момент ISO → «7 дек»; `null` → прочерк. */
export function shortDate(value: string | null, locale: Locale): string {
  return value === null ? EMPTY_VALUE : formatDate(value, locale);
}

/** Волна закрывается в полночь после последнего дня сбора: сам этот день — на миг раньше. */
export function lastCollectionMoment(endsAt: string): string {
  return new Date(Date.parse(endsAt) - 1).toISOString();
}

/** Срок волны «28–30 дек»: оба дня — дни сбора. */
export function wavePeriod(startsAt: string, endsAt: string, locale: Locale): string {
  return formatDateRange(startsAt, lastCollectionMoment(endsAt), locale);
}

/** Момент ISO → «7 дек, 14:05» (Asia/Tashkent). */
export function dateTime(value: string | null, locale: Locale): string {
  return value === null ? EMPTY_VALUE : formatDate(value, locale, "dateTime");
}

export function money(value: number | null, locale: Locale): string {
  return value === null ? EMPTY_VALUE : formatPrice(value, locale);
}

export function amount(value: number | null | undefined, locale: Locale, digits = 0): string {
  return value === null || value === undefined ? EMPTY_VALUE : formatNumber(value, locale, digits);
}

export function percent(value: number | null | undefined, locale: Locale): string {
  return value === null || value === undefined ? EMPTY_VALUE : formatPercent(value, locale, 1);
}

const KIB = 1024;
const MIB = KIB * KIB;

/** Размер файла: «842 КБ» / «2,4 МБ» — единицы из словаря вызывающего. */
export function fileSizeParts(bytes: number): { value: number; unit: "kb" | "mb" } {
  return bytes >= MIB ? { value: bytes / MIB, unit: "mb" } : { value: bytes / KIB, unit: "kb" };
}
