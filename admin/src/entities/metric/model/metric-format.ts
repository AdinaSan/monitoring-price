import { formatNumber, formatPercent, type Locale } from "@pm/i18n";
import type { MetricFormat } from "@/shared/api";
import { EMPTY_VALUE } from "@/shared/lib/format-values";

const NBSP = " ";
const PERCENT_FACTOR = 100;

/**
 * Значение метрики по её формату: `number` — число, `percent` — доля ×100 с «%», `sum` — сумы.
 * Знаков — `decimals` метрики (у PI — 2); `null` («посчитать нельзя») — прочерк.
 */
export function formatMetricValue(
  value: number | null,
  format: MetricFormat,
  decimals: number,
  locale: Locale,
  sumUnit: string,
): string {
  if (value === null) return EMPTY_VALUE;
  switch (format) {
    case "number":
      return formatNumber(value, locale, decimals);
    case "percent":
      return formatPercent(value * PERCENT_FACTOR, locale, decimals);
    case "sum":
      return `${formatNumber(value, locale, decimals)}${NBSP}${sumUnit}`;
  }
}
