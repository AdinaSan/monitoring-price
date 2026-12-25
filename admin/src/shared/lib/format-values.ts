import {
  formatDate,
  formatDateRange,
  formatNumber,
  formatPrice,
  formatPercent,
  formatTime,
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

/** Сбор (волна) так, как его видит пользователь: корзина и даты, без номера (Q-61). */
export interface CollectionRef {
  id: string;
  basket: { code: string };
  starts_at: string;
  ends_at: string;
}

export const LABEL_SEPARATOR = " · ";

/** «KVI · 28–30 дек». */
export function collectionLabel(wave: Omit<CollectionRef, "id">, locale: Locale): string {
  return [wave.basket.code, wavePeriod(wave.starts_at, wave.ends_at, locale)].join(LABEL_SEPARATOR);
}

/**
 * Подписи сборов для списка, по id. Два сбора корзины на одни и те же даты различаются временем
 * старта: «KVI · 28–30 дек · 14:20».
 */
export function collectionLabels(
  waves: readonly CollectionRef[],
  locale: Locale,
): ReadonlyMap<string, string> {
  const plain = waves.map((wave) => collectionLabel(wave, locale));
  return new Map(
    waves.map((wave, index) => {
      const label = plain[index] ?? "";
      const repeated = plain.filter((other) => other === label).length > 1;
      return [
        wave.id,
        repeated ? [label, formatTime(wave.starts_at)].join(LABEL_SEPARATOR) : label,
      ];
    }),
  );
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
