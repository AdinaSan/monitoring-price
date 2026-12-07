import { useTranslation } from "react-i18next";
import {
  DEFAULT_LOCALE,
  formatDate,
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
