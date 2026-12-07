import { PackUnit } from '../../../common/enums';

/** Величина фасовки: масса, объём или штуки; внутри — множитель к базовой единице (г, мл, шт). */
const UNIT_BASE: Readonly<
  Record<PackUnit, { dimension: string; factor: number }>
> = {
  [PackUnit.Gram]: { dimension: 'mass', factor: 1 },
  [PackUnit.Kilogram]: { dimension: 'mass', factor: 1000 },
  [PackUnit.Milliliter]: { dimension: 'volume', factor: 1 },
  [PackUnit.Liter]: { dimension: 'volume', factor: 1000 },
  [PackUnit.Piece]: { dimension: 'count', factor: 1 },
};

/** Сотые сума: расчётная цена хранится с копейками (`numeric(14,2)`). */
const CENTS = 100;

export interface Pack {
  qty: number;
  unit: PackUnit;
}

/**
 * Цена аналога в пересчёте на нашу фасовку (BE-4.01; ТЗ §4): «900 г за 29 900 → 33 222,22 за 1 кг».
 * Разные величины (кг и шт) или наша фасовка не задана — `null`: сравнивать нельзя.
 */
export function pricePerOurPack(
  price: number,
  analog: Pack,
  our: Pack | null,
): number | null {
  if (our === null) {
    return null;
  }
  const from = UNIT_BASE[analog.unit];
  const to = UNIT_BASE[our.unit];
  if (from.dimension !== to.dimension) {
    return null;
  }
  const perOur = (price * our.qty * to.factor) / (analog.qty * from.factor);
  return Math.round(perOur * CENTS) / CENTS;
}
