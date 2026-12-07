import { formatDelta, formatPrice } from "@pm/i18n";
import type { ReviewRow } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";

/** Знаков после запятой у отклонения, %. */
const DELTA_DIGITS = 1;

export function useRowFormat() {
  const { locale } = useLocale();
  return {
    money: (value: number | null) => (value === null ? "—" : formatPrice(value, locale)),
    delta: (row: ReviewRow) =>
      row.deviation_percent === null
        ? "—"
        : formatDelta(row.deviation_percent, locale, {
            unit: "percent",
            fractionDigits: DELTA_DIGITS,
          }),
  };
}
