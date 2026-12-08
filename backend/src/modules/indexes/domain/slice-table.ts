import { type CompiledFormula, compileFormula } from '../../metrics/formula';
import {
  type MetricSlice,
  metricSlices,
  type SliceDimension,
} from '../../pi/domain/metric-slices';
import type { PiRow } from '../../pi/domain/pi-rows';

/** Покрытие «N из M» и число аналогов считаются всегда одинаково, не из справочника (как в PI). */
export const COVERAGE_COUNTERS = {
  found: compileFormula('COUNT(found)'),
  total: compileFormula('COUNT()'),
  analog: compileFormula('COUNT(AND(found, is_analog))'),
} as const;

/** Разрез и значения формул в нём (ключ — имя формулы во входном наборе). */
export interface SliceCell<K extends string> {
  chainId: string | null;
  regionId: string | null;
  skuId: string | null;
  categoryId: string | null;
  kmNumber: number | null;
  /** Значения формул; нет ключа — формула в этом разрезе не посчитана. */
  values: Partial<Record<K, number | null>>;
}

/**
 * Значения набора формул в разрезах по измерениям `dimensions` (BE-11.01, BE-11.05): каждая
 * формула считается тем же движком метрик, что PI и выгрузка (`metricSlices`).
 */
export function sliceTable<K extends string>(
  rows: readonly PiRow[],
  dimensions: readonly SliceDimension[],
  formulas: Readonly<Record<K, CompiledFormula>>,
): SliceCell<K>[] {
  const names = Object.keys(formulas).filter((name): name is K =>
    Object.hasOwn(formulas, name),
  );
  const cells = new Map<string, SliceCell<K>>();
  for (const name of names) {
    for (const slice of metricSlices(formulas[name], rows, [dimensions])) {
      const key = cellKey(slice);
      const cell = cells.get(key) ?? newCell<K>(slice);
      cell.values[name] = slice.value;
      cells.set(key, cell);
    }
  }
  return [...cells.values()];
}

function newCell<K extends string>(slice: MetricSlice): SliceCell<K> {
  return {
    chainId: slice.chainId,
    regionId: slice.regionId,
    skuId: slice.skuId,
    categoryId: slice.categoryId,
    kmNumber: slice.kmNumber,
    values: {},
  };
}

function cellKey(slice: MetricSlice): string {
  return [
    slice.chainId,
    slice.regionId,
    slice.skuId,
    slice.categoryId,
    slice.kmNumber,
  ].join('|');
}

/** Счётчик из ячейки: отсутствует или пуст — 0. */
export function countOf(value: number | null | undefined): number {
  return value ?? 0;
}
