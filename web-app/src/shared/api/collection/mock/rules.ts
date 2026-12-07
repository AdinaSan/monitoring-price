import type { PreviousPrice, RowWarning } from "../../contracts/collection";

/** Пороги предупреждений мока (на бэкенде — параметры системы, ТЗ §7). */
const DEVIATION_THRESHOLD = 0.3;
const RATIO_REVIEW_THRESHOLD = 2;

/** Предупреждения по цене на полке относительно прошлой (контракт, раздел «Предупреждения»). */
export function priceWarnings(
  shelfPrice: number | null,
  previous: PreviousPrice | null,
): RowWarning[] {
  const before = previous?.shelf_price ?? null;
  if (shelfPrice === null || before === null || before <= 0) return [];
  const warnings: RowWarning[] = [];
  if (Math.abs(shelfPrice - before) / before > DEVIATION_THRESHOLD) {
    warnings.push("price_deviation");
  }
  const ratio = shelfPrice / before;
  if (ratio >= RATIO_REVIEW_THRESHOLD || ratio <= 1 / RATIO_REVIEW_THRESHOLD) {
    warnings.push("extra_zero");
  }
  return warnings;
}
