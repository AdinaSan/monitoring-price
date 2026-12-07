import type { FormulaValue } from './formula-fields';

const DECIMAL_BASE = 10;

/** Как Excel: ИСТИНА = 1, ЛОЖЬ = 0; пусто остаётся пустым. */
export function toNumber(value: FormulaValue): number | null {
  if (value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return Number.isFinite(value) ? value : null;
}

/** Условие: число ≠ 0 — истина, как в Excel. */
export function toBoolean(value: FormulaValue): boolean | null {
  if (value === null) return null;
  return typeof value === 'boolean' ? value : value !== 0;
}

/** `ROUND` Excel: половина — от нуля (2,5 → 3; −2,5 → −3); отрицательные знаки — до десятков, сотен. */
export function roundHalfAwayFromZero(value: number, digits: number): number {
  const factor = DECIMAL_BASE ** Math.trunc(digits);
  const scaled = Math.abs(value) * factor;
  // Поправка на двоичное представление: 1,005 × 100 = 100,49999… должно округлиться до 101.
  const rounded = Math.round(scaled + scaled * Number.EPSILON);
  return (Math.sign(value) * rounded) / factor;
}
