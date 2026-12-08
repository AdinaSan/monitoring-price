/** Округление до `decimals` знаков после запятой. */
export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Среднее с округлением до 0,1; пустой список — null. */
export function averageOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((total, value) => total + value, 0);
  return roundTo(sum / values.length, 1);
}

/** Медиана рынка считается, если цен не меньше трёх (ТЗ §6). */
export const MEDIAN_MIN_PRICES = 3;

/** Медиана; при чётном числе — среднее двух средних. Меньше `minCount` значений — null. */
export function medianOf(
  values: readonly number[],
  minCount = MEDIAN_MIN_PRICES,
): number | null {
  if (values.length === 0 || values.length < minCount) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  if (sorted.length % 2 === 1) return upper;
  return ((sorted[middle - 1] ?? upper) + upper) / 2;
}

/** Округление, сохраняющее null. */
export function roundOrNull(value: number | null, decimals: number) {
  return value === null ? null : roundTo(value, decimals);
}
