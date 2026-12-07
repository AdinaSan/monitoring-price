import { FormulaFunction } from './formula-functions';

const HALF = 2;

/**
 * Агрегат по значениям строк. Как Excel: сумма и количество пустого набора — 0; среднее, медиана,
 * минимум и максимум пустого набора — пусто (`null`). Медиана чётного числа — среднее двух средних.
 */
export function aggregate(
  fn: FormulaFunction,
  values: readonly number[],
): number | null {
  switch (fn) {
    case FormulaFunction.Sum:
      return sum(values);
    case FormulaFunction.Count:
      return values.length;
    default:
      if (values.length === 0) return null;
  }
  switch (fn) {
    case FormulaFunction.Average:
      return sum(values) / values.length;
    case FormulaFunction.Median:
      return median(values);
    case FormulaFunction.Min:
      return Math.min(...values);
    default:
      return Math.max(...values);
  }
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / HALF);
  const upper = sorted[middle] ?? 0;
  if (sorted.length % HALF === 1) return upper;
  return ((sorted[middle - 1] ?? upper) + upper) / HALF;
}
