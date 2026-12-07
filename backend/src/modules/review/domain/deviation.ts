const PERCENT = 100;
/** Отклонение показываем с одним знаком после запятой. */
const DEVIATION_FACTOR = 10;

/** Отклонение цены от прошлой, % с одним знаком; `null` — сравнить не с чем. */
export function deviationPercent(
  price: number | null,
  previous: number | null | undefined,
): number | null {
  if (price === null || previous === null || previous === undefined) {
    return null;
  }
  if (previous <= 0) return null;
  const percent = ((price - previous) / previous) * PERCENT;
  return Math.round(percent * DEVIATION_FACTOR) / DEVIATION_FACTOR;
}
