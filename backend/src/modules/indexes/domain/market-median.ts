import {
  type CompiledFormula,
  evaluateFormula,
  FormulaField,
  type FormulaRow,
} from '../../metrics/formula';
import { SliceDimension } from '../../pi/domain/metric-slices';
import type { PiRow } from '../../pi/domain/pi-rows';
import { countOf, COVERAGE_COUNTERS, sliceTable } from './slice-table';

/** Формулы справочника: `market_median`, `min_price`, `max_price`, `pi_median` (Q-48). */
export interface MedianFormulas {
  median: CompiledFormula;
  min: CompiledFormula;
  max: CompiledFormula;
  piMedian: CompiledFormula;
}

/** Рынок по SKU в регионе (BE-11.02). */
export interface SkuMarket {
  regionId: string;
  skuId: string;
  categoryId: string | null;
  kmNumber: number | null;
  /** Наша цена: самая частая среди строк конкурентов (зональные магазины могут отличаться). */
  ourPrice: number | null;
  salesQty: number | null;
  median: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  /** У скольких конкурентов SKU найден и сколько конкурентов в волне. */
  found: number;
  total: number;
}

/** PI к медиане рынка по региону (`regionId = null` — по всем регионам). */
export interface MedianIndex {
  regionId: string | null;
  value: number | null;
  /** SKU с медианой (найдены у 3+ конкурентов) и всего SKU. */
  withMedian: number;
  total: number;
}

/**
 * Медиана, минимум и максимум цен конкурентов по SKU региона — те же метрики справочника,
 * что в колонках выгрузки (BE-5.10): медиана — от 3 конкурентов, базары входят, при чётном
 * числе — среднее двух средних (формула `market_median` по умолчанию).
 */
export function skuMarkets(
  rows: readonly PiRow[],
  formulas: MedianFormulas,
): SkuMarket[] {
  const groups = groupBySku(rows);
  return sliceTable(rows, [SliceDimension.Region, SliceDimension.Sku], {
    median: formulas.median,
    min: formulas.min,
    max: formulas.max,
    found: COVERAGE_COUNTERS.found,
    total: COVERAGE_COUNTERS.total,
  }).flatMap((cell) => {
    const members = groups.get(skuKey(cell.regionId ?? '', cell.skuId ?? ''));
    const first = members?.[0];
    if (first === undefined) return [];
    return [
      {
        regionId: first.regionId,
        skuId: first.skuId,
        categoryId: first.categoryId,
        kmNumber: first.kmNumber,
        ourPrice: mostCommon(members, FormulaField.OurPrice),
        salesQty: mostCommon(members, FormulaField.SalesQty),
        median: cell.values.median ?? null,
        minPrice: cell.values.min ?? null,
        maxPrice: cell.values.max ?? null,
        found: countOf(cell.values.found),
        total: countOf(cell.values.total),
      },
    ];
  });
}

/**
 * PI к медиане рынка по формуле `pi_median` (по умолчанию Σ(наша × Q) / Σ(медиана × Q) по SKU
 * с медианой) — на одной строке на SKU региона, чтобы вес SKU не зависел от числа конкурентов.
 */
export function medianIndexes(
  markets: readonly SkuMarket[],
  formula: CompiledFormula,
): MedianIndex[] {
  const byRegion = new Map<string, SkuMarket[]>();
  for (const market of markets) {
    const members = byRegion.get(market.regionId);
    if (members) members.push(market);
    else byRegion.set(market.regionId, [market]);
  }
  const index = (regionId: string | null, members: readonly SkuMarket[]) => ({
    regionId,
    value: evaluateFormula(formula, members.map(toFormulaRow)),
    withMedian: members.filter((market) => market.median !== null).length,
    total: members.length,
  });
  return [
    ...[...byRegion].map(([regionId, members]) => index(regionId, members)),
    index(null, markets),
  ];
}

function toFormulaRow(market: SkuMarket): FormulaRow {
  return {
    [FormulaField.OurPrice]: market.ourPrice,
    [FormulaField.SalesQty]: market.salesQty,
    [FormulaField.MarketMedian]: market.median,
  };
}

function groupBySku(rows: readonly PiRow[]): Map<string, PiRow[]> {
  const groups = new Map<string, PiRow[]>();
  for (const row of rows) {
    const key = skuKey(row.regionId, row.skuId);
    const members = groups.get(key);
    if (members) members.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

function skuKey(regionId: string, skuId: string): string {
  return `${regionId}|${skuId}`;
}

/** Самое частое числовое значение поля (при равенстве — меньшее, чтобы ответ был стабильным). */
export function mostCommon(
  rows: readonly PiRow[] | undefined,
  field: FormulaField,
): number | null {
  const counts = new Map<number, number>();
  for (const row of rows ?? []) {
    const value = row.values[field];
    if (typeof value === 'number')
      counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  let best: number | null = null;
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (
      count > bestCount ||
      (count === bestCount && best !== null && value < best)
    ) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}
