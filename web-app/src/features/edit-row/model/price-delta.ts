import type { PreviousPrice } from "@/shared/api/contracts/collection";

const PERCENT = 100;

/** Изменение цены на полке к прошлой, в процентах (целое); `null`, если сравнивать не с чем. */
export function priceDeltaPercent(
  shelfPrice: number | null,
  previous: PreviousPrice | null,
): number | null {
  const before = previous?.shelf_price ?? null;
  if (shelfPrice === null || before === null || before <= 0) return null;
  return Math.round(((shelfPrice - before) / before) * PERCENT);
}

/** Во сколько раз цена на полке отличается от прошлой (для текста «лишний ноль»). */
export function priceRatio(
  shelfPrice: number | null,
  previous: PreviousPrice | null,
): number | null {
  const before = previous?.shelf_price ?? null;
  if (shelfPrice === null || before === null || before <= 0) return null;
  return shelfPrice / before;
}
