import { useTranslation } from "react-i18next";
import {
  DEFAULT_LOCALE,
  formatDate,
  formatDateRange,
  formatPrice,
  parseLocale,
  type DateInput,
  type DateStyle,
  type Locale,
} from "@pm/i18n";

/** Текущий язык интерфейса. */
export function useLocale(): Locale {
  const { i18n } = useTranslation();
  return parseLocale(i18n.language) ?? DEFAULT_LOCALE;
}

/** Форматтер цены в текущем языке (`@pm/i18n`). */
export function usePriceFormatter(): (amount: number) => string {
  const locale = useLocale();
  return (amount) => formatPrice(amount, locale);
}

/** Форматтер даты в текущем языке и часовом поясе системы (`@pm/i18n`). */
export function useDateFormatter(): (date: DateInput, style?: DateStyle) => string {
  const locale = useLocale();
  return (date, style) => formatDate(date, locale, style);
}

/**
 * Даты сбора «28–30 дек»: оба дня — дни сбора (`endsAt` — полночь после последнего дня).
 * Так оператор видит сбор вместо номера волны (Q-61).
 */
export function usePeriodFormatter(): (startsAt: string, endsAt: string) => string {
  const locale = useLocale();
  return (startsAt, endsAt) => formatDateRange(startsAt, new Date(Date.parse(endsAt) - 1), locale);
}
