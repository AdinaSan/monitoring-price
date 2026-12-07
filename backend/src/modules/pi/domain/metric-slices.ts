import { MetricLevel } from '../../../common/enums';
import {
  type CompiledFormula,
  evaluateFormula,
  FormulaField,
} from '../../metrics/formula';
import type { PiRow } from './pi-rows';

/** Измерение разреза; не заданное в разрезе — «все». */
export enum SliceDimension {
  Chain = 'chain',
  Region = 'region',
  Sku = 'sku',
  Category = 'category',
  Km = 'km',
}

export interface MetricSlice {
  /** По каким измерениям разрез (остальные — «все»). */
  dimensions: readonly SliceDimension[];
  chainId: string | null;
  regionId: string | null;
  skuId: string | null;
  categoryId: string | null;
  kmNumber: number | null;
  value: number | null;
  rows: number;
}

/**
 * Разрезы, в которых считается метрика уровня (BE-5.17): `competitor` — по сети в регионе и по сети
 * во всех регионах (вес SKU один на все регионы, Q-41); `category`/`km` — по сети внутри категории/КМ.
 */
export const LEVEL_SLICES: Readonly<
  Record<MetricLevel, readonly (readonly SliceDimension[])[]>
> = {
  [MetricLevel.Sku]: [[SliceDimension.Region, SliceDimension.Sku]],
  [MetricLevel.Competitor]: [
    [SliceDimension.Chain, SliceDimension.Region],
    [SliceDimension.Chain],
  ],
  [MetricLevel.Category]: [[SliceDimension.Chain, SliceDimension.Category]],
  [MetricLevel.Km]: [[SliceDimension.Chain, SliceDimension.Km]],
  [MetricLevel.Basket]: [[SliceDimension.Region], []],
  [MetricLevel.Region]: [[SliceDimension.Region]],
  [MetricLevel.Wave]: [[]],
};

/** Значение метрики в каждом разрезе. */
export function metricSlices(
  formula: CompiledFormula,
  rows: readonly PiRow[],
  slices: readonly (readonly SliceDimension[])[],
): MetricSlice[] {
  return slices.flatMap((dimensions) =>
    [...group(rows, dimensions).values()].map((members) => {
      const first = members[0];
      const has = (dimension: SliceDimension) =>
        first !== undefined && dimensions.includes(dimension);
      return {
        dimensions,
        chainId: has(SliceDimension.Chain) ? (first?.chainId ?? null) : null,
        regionId: has(SliceDimension.Region) ? (first?.regionId ?? null) : null,
        skuId: has(SliceDimension.Sku) ? (first?.skuId ?? null) : null,
        categoryId: has(SliceDimension.Category)
          ? (first?.categoryId ?? null)
          : null,
        kmNumber: has(SliceDimension.Km) ? (first?.kmNumber ?? null) : null,
        value: evaluateFormula(
          formula,
          members.map((row) => row.values),
        ),
        rows: members.length,
      };
    }),
  );
}

/**
 * Медиана рынка по SKU (метрика `market_median`, Q-41: от 3 конкурентов, базары входят) в каждую
 * строку SKU региона — для формул вроде «PI к медиане».
 */
export function withMarketMedian(
  rows: readonly PiRow[],
  medianFormula: CompiledFormula,
): PiRow[] {
  const medians = new Map<string, number | null>();
  for (const [key, members] of group(rows, [
    SliceDimension.Region,
    SliceDimension.Sku,
  ])) {
    medians.set(
      key,
      evaluateFormula(
        medianFormula,
        members.map((row) => row.values),
      ),
    );
  }
  return rows.map((row) => ({
    ...row,
    values: {
      ...row.values,
      [FormulaField.MarketMedian]:
        medians.get(keyOf(row, [SliceDimension.Region, SliceDimension.Sku])) ??
        null,
    },
  }));
}

function group(
  rows: readonly PiRow[],
  dimensions: readonly SliceDimension[],
): Map<string, PiRow[]> {
  const groups = new Map<string, PiRow[]>();
  for (const row of rows) {
    const key = keyOf(row, dimensions);
    const members = groups.get(key);
    if (members) members.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

function keyOf(row: PiRow, dimensions: readonly SliceDimension[]): string {
  const parts: Record<SliceDimension, string> = {
    [SliceDimension.Chain]: row.chainId,
    [SliceDimension.Region]: row.regionId,
    [SliceDimension.Sku]: row.skuId,
    [SliceDimension.Category]: row.categoryId ?? '',
    [SliceDimension.Km]: String(row.kmNumber ?? ''),
  };
  return dimensions.map((dimension) => parts[dimension]).join('|');
}
