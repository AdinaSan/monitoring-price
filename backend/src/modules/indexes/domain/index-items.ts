import type { CompiledFormula } from '../../metrics/formula';
import type { SliceDimension } from '../../pi/domain/metric-slices';
import type { PiRow } from '../../pi/domain/pi-rows';
import { countOf, COVERAGE_COUNTERS, sliceTable } from './slice-table';

/** Формулы справочника метрик, нужные индексам (Q-48: те же, что в выгрузке и на дашборде). */
export interface IndexFormulas {
  /** Метрика `pi`. */
  pi: CompiledFormula;
  /** Метрика `analog_share`. */
  analogShare: CompiledFormula;
}

/** Формулы отчёта по категориям и КМ (BE-11.05): метрики `cheaper_count`, `pricier_count`, `equal_count`. */
export interface ComparisonFormulas {
  cheaper: CompiledFormula;
  pricier: CompiledFormula;
  equal: CompiledFormula;
}

/** PI в разрезе: значение, покрытие «N из M» и доля аналогов. */
export interface IndexItem {
  chainId: string | null;
  regionId: string | null;
  categoryId: string | null;
  kmNumber: number | null;
  pi: number | null;
  found: number;
  total: number;
  analog: number;
  analogShare: number | null;
}

/** Строка отчёта: PI в разрезе и сколько SKU у нас дешевле, дороже, по той же цене. */
export interface ComparisonItem extends IndexItem {
  cheaper: number;
  pricier: number;
  equal: number;
}

/** PI, покрытие и доля аналогов в каждом разрезе по измерениям `dimensions`. */
export function indexItems(
  rows: readonly PiRow[],
  dimensions: readonly SliceDimension[],
  formulas: IndexFormulas,
): IndexItem[] {
  return sliceTable(rows, dimensions, {
    ...COVERAGE_COUNTERS,
    pi: formulas.pi,
    analogShare: formulas.analogShare,
  }).map((cell) => ({
    chainId: cell.chainId,
    regionId: cell.regionId,
    categoryId: cell.categoryId,
    kmNumber: cell.kmNumber,
    pi: cell.values.pi ?? null,
    found: countOf(cell.values.found),
    total: countOf(cell.values.total),
    analog: countOf(cell.values.analog),
    analogShare: cell.values.analogShare ?? null,
  }));
}

/** PI и сравнение цен «дешевле / дороже / равно» в каждом разрезе (отчёт BE-11.05). */
export function comparisonItems(
  rows: readonly PiRow[],
  dimensions: readonly SliceDimension[],
  formulas: IndexFormulas & ComparisonFormulas,
): ComparisonItem[] {
  const counts = new Map(
    sliceTable(rows, dimensions, {
      cheaper: formulas.cheaper,
      pricier: formulas.pricier,
      equal: formulas.equal,
    }).map((cell) => [itemKey(cell), cell.values]),
  );
  return indexItems(rows, dimensions, formulas).map((item) => {
    const values = counts.get(itemKey(item));
    return {
      ...item,
      cheaper: countOf(values?.cheaper),
      pricier: countOf(values?.pricier),
      equal: countOf(values?.equal),
    };
  });
}

function itemKey(item: {
  chainId: string | null;
  regionId: string | null;
  categoryId: string | null;
  kmNumber: number | null;
}): string {
  return [item.chainId, item.regionId, item.categoryId, item.kmNumber].join(
    '|',
  );
}
