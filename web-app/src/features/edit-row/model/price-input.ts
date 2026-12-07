import { formatNumber, type Locale } from "@pm/i18n";
import { MAX_PRICE_DIGITS } from "@/shared/config/constants";

/** Оставляет в строке только цифры (без ведущих нулей), не больше `MAX_PRICE_DIGITS`. */
export function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+/, "").slice(0, MAX_PRICE_DIGITS);
}

/** «12900» → «12 900» (разделитель групп зависит от языка); пустая строка остаётся пустой. */
export function formatDigits(digits: string, locale: Locale): string {
  return digits === "" ? "" : formatNumber(Number(digits), locale);
}

/** Сумма из строки цифр; `null` для пустой строки и нуля. */
export function toAmount(digits: string): number | null {
  if (digits === "") return null;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}
