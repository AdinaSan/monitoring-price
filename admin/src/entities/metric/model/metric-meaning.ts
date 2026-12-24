import type { TFunction } from "i18next";
import type { Metric } from "@/shared/api";

/** Коды стандартных метрик: у каждой есть объяснение простыми словами `metrics.meaning_<код>`. */
export const EXPLAINED_METRICS = [
  "pi",
  "market_median",
  "pi_median",
  "min_price",
  "max_price",
  "price_deviation",
  "coverage",
  "analog_share",
  "promo_share",
  "cheaper_count",
  "pricier_count",
  "equal_count",
  "avg_diff",
  "avg_diff_cheaper",
  "avg_diff_pricier",
] as const;

/**
 * Что показывает метрика, простыми словами. `null` — своя или изменённая: её формулу задал офис, и готовое
 * объяснение могло бы врать.
 */
export function metricMeaning(
  metric: Pick<Metric, "code" | "is_standard" | "is_customized">,
  t: TFunction,
): string | null {
  if (!metric.is_standard || metric.is_customized) return null;
  const code = EXPLAINED_METRICS.find((item) => item === metric.code);
  return code ? t(`metrics.meaning_${code}`) : null;
}
