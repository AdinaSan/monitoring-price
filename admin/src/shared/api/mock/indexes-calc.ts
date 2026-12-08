import type { ContributionItem } from "../types";
import type { IndexRow } from "./indexes-state";

/** Режим расчёта: официальный (только утверждённые маркеты) и «только точные совпадения». */
export interface CalcMode {
  official: boolean;
  exactOnly: boolean;
}

export interface Coverage {
  pi: number | null;
  found: number;
  total: number;
  analog: number;
  analog_share: number | null;
}

/** Строка входит в PI: товар найден, проверка офиса не нужна, маркет утверждён (для официального), не аналог (для точных). */
export function usable(row: IndexRow, mode: CalcMode): boolean {
  return (
    row.competitorPrice !== null &&
    !row.pendingCheck &&
    (!mode.official || row.approved) &&
    (!mode.exactOnly || !row.analog)
  );
}

/** Строки с ценой в 2+ раза от нашей, которые ждут проверки офиса. */
export function pendingCount(rows: readonly IndexRow[], mode: CalcMode): number {
  return rows.filter((row) => row.pendingCheck && (!mode.official || row.approved)).length;
}

/** PI = Σ(наша × Q) / Σ(конкурент × Q) по найденным SKU, покрытие «N из M» и доля аналогов. */
export function coverage(rows: readonly IndexRow[], mode: CalcMode): Coverage {
  const found = rows.filter((row) => usable(row, mode));
  let ours = 0;
  let theirs = 0;
  for (const row of found) {
    ours += row.ourPrice * row.item.volume;
    theirs += (row.competitorPrice ?? 0) * row.item.volume;
  }
  const analog = found.filter((row) => row.analog).length;
  return {
    pi: theirs > 0 ? ours / theirs : null,
    found: found.length,
    total: rows.length,
    analog,
    analog_share: found.length > 0 ? analog / found.length : null,
  };
}

/** Сколько SKU у нас дешевле, дороже и по той же цене («равно» — только полное совпадение). */
export function priceCompare(rows: readonly IndexRow[], mode: CalcMode) {
  const found = rows.filter((row) => usable(row, mode));
  const diff = (row: IndexRow) => row.ourPrice - (row.competitorPrice ?? 0);
  return {
    cheaper: found.filter((row) => diff(row) < 0).length,
    pricier: found.filter((row) => diff(row) > 0).length,
    equal: found.filter((row) => diff(row) === 0).length,
  };
}

export function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = key(item);
    const list = groups.get(name);
    if (list) list.push(item);
    else groups.set(name, [item]);
  }
  return groups;
}

/**
 * Вклад SKU в PI − 1 по сети: вес = конкурент × Q / Σ(конкурент × Q), отклонение = наша / конкурент − 1,
 * вклад = вес × отклонение; сумма вкладов сети равна PI − 1.
 */
export function contributionsOf(
  rows: readonly IndexRow[],
  mode: CalcMode,
  withVolume: boolean,
): ContributionItem[] {
  const found = rows.filter((row) => usable(row, mode));
  return [...groupBy(found, (row) => row.chainId).values()].flatMap((chainRows) => {
    const denominator = chainRows.reduce(
      (sum, row) => sum + (row.competitorPrice ?? 0) * row.item.volume,
      0,
    );
    return chainRows.map((row): ContributionItem => {
      const price = row.competitorPrice ?? 0;
      const weight = denominator > 0 ? (price * row.item.volume) / denominator : 0;
      const deviation = price > 0 ? row.ourPrice / price - 1 : 0;
      return {
        sku: row.item.sku,
        chain_id: row.chainId,
        region_id: row.regionId,
        our_price: row.ourPrice,
        competitor_price: price,
        ...(withVolume ? { sales_volume: row.item.volume } : {}),
        weight,
        deviation,
        contribution: weight * deviation,
      };
    });
  });
}

/** Медиана: при чётном числе цен — среднее двух средних. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 0 ? ((sorted[middle - 1] ?? 0) + upper) / 2 : upper;
}
