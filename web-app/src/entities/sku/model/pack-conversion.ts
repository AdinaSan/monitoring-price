import type { PackUnit } from "@/shared/api/contracts/collection";

/** Величина фасовки и множитель к базовой единице (г, мл, шт) — как на бэкенде (`pack-conversion.ts`). */
const UNIT_BASE: Readonly<Record<PackUnit, { dimension: string; factor: number }>> = {
  g: { dimension: "mass", factor: 1 },
  kg: { dimension: "mass", factor: 1000 },
  ml: { dimension: "volume", factor: 1 },
  l: { dimension: "volume", factor: 1000 },
  pcs: { dimension: "count", factor: 1 },
};

/** Порядок единиц в переключателе фасовки аналога. */
export const PACK_UNITS: readonly PackUnit[] = ["g", "kg", "ml", "l", "pcs"];

/** Единица фасовки аналога, если у нашего SKU фасовка не задана. */
export const DEFAULT_PACK_UNIT: PackUnit = "g";

export interface Pack {
  qty: number;
  unit: PackUnit;
}

/**
 * Цена аналога за нашу фасовку для подсказки в карточке (ТЗ §6, ответ 3.1): «900 г за 29 900 → 33 222
 * за 1 кг». Разные величины или наша фасовка не задана — `null`. На экране округляется до сума;
 * в индекс идёт значение сервера.
 */
export function pricePerOurPack(price: number, analog: Pack, our: Pack | null): number | null {
  if (our === null || analog.qty <= 0) return null;
  const from = UNIT_BASE[analog.unit];
  const to = UNIT_BASE[our.unit];
  if (from.dimension !== to.dimension) return null;
  return (price * our.qty * to.factor) / (analog.qty * from.factor);
}
