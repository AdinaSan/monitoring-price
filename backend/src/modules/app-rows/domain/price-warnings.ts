import { RowWarning } from '../../../common/enums';

/** Пороги предупреждений — параметры системы (ТЗ §4, §5, §6). */
export interface PriceWarningThresholds {
  /** `price_deviation_threshold_percent`: отклонение от прошлой цены строго больше, % (30). */
  deviationPercent: number;
  /** `price_ratio_review_threshold`: цена в столько раз и более выше или ниже прошлой или нашей (2). */
  extraZeroRatio: number;
}

/** С чем сравнивается цена строки. */
export interface PriceRefs {
  /** Прошлая цена на полке у этого конкурента; null — первая волна. */
  previousShelfPrice: number | null;
  /** Цена Korzinka для этого маркета (парный магазин или корзина); null — неизвестна. */
  ourPrice: number | null;
}

const PERCENT_SCALE = 100;

/** max/min ≥ порога — цены различаются «в разы» (в обе стороны). */
function farApart(a: number, b: number, ratio: number): boolean {
  return Math.max(a, b) >= ratio * Math.min(a, b);
}

/**
 * Предупреждения по цене (BE-3.06, BE-4.12; контракт «Предупреждения»):
 * - `price_deviation` — |цена − прошлая| / прошлая > порога, %; сравнение в целых числах
 *   (|Δ| × 100 > порог × прошлая), чтобы ровно 30% не давало ложного срабатывания;
 * - `extra_zero` — цена и прошлая различаются в порог раз и более («лишний ноль» в обе стороны);
 * - `our_price_gap` — цена и цена Korzinka различаются в тот же порог раз и более: ловит
 *   ошибку ввода и в первой волне, когда прошлой цены нет.
 */
export function priceWarnings(
  price: number,
  refs: PriceRefs,
  thresholds: PriceWarningThresholds,
): RowWarning[] {
  if (price <= 0) return [];
  const warnings: RowWarning[] = [];
  const previous = refs.previousShelfPrice;
  if (previous !== null && previous > 0) {
    const delta = Math.abs(price - previous);
    if (delta * PERCENT_SCALE > thresholds.deviationPercent * previous) {
      warnings.push(RowWarning.PriceDeviation);
    }
    if (farApart(price, previous, thresholds.extraZeroRatio)) {
      warnings.push(RowWarning.ExtraZero);
    }
  }
  const ours = refs.ourPrice;
  if (
    ours !== null &&
    ours > 0 &&
    farApart(price, ours, thresholds.extraZeroRatio)
  ) {
    warnings.push(RowWarning.OurPriceGap);
  }
  return warnings;
}
