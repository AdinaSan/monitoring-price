import { MetricLevel } from '../../../common/enums';
import { type CompiledFormula, compileFormula } from '../../metrics/formula';
import {
  LEVEL_SLICES,
  type MetricSlice,
  metricSlices,
  SliceDimension,
} from './metric-slices';
import type { PiRow } from './pi-rows';

/** Покрытие и оборот считаются всегда одинаково, не из справочника: это «N из M» и снимок. */
const COUNTERS = {
  found: compileFormula('COUNT(found)'),
  total: compileFormula('COUNT()'),
  analog: compileFormula('COUNT(AND(found, is_analog))'),
  ourTurnover: compileFormula('SUM(our_price * sales_qty, found)'),
  competitorTurnover: compileFormula(
    'SUM(competitor_price * sales_qty, found)',
  ),
} as const;

/** Разрезы PI (BE-5.07): сеть в регионе, сеть во всех регионах, сеть × категория, сеть × КМ. */
export const PI_SLICES: readonly (readonly SliceDimension[])[] = [
  ...LEVEL_SLICES[MetricLevel.Competitor],
  [SliceDimension.Chain, SliceDimension.Category],
  [SliceDimension.Chain, SliceDimension.Km],
];

/** Вид разреза PI. */
export enum PiSlice {
  ChainRegion = 'chain_region',
  Chain = 'chain',
  ChainCategory = 'chain_category',
  ChainKm = 'chain_km',
}

const SLICE_OF: ReadonlyMap<string, PiSlice> = new Map([
  [[SliceDimension.Chain, SliceDimension.Region].join(), PiSlice.ChainRegion],
  [[SliceDimension.Chain].join(), PiSlice.Chain],
  [
    [SliceDimension.Chain, SliceDimension.Category].join(),
    PiSlice.ChainCategory,
  ],
  [[SliceDimension.Chain, SliceDimension.Km].join(), PiSlice.ChainKm],
]);

export interface PiItem {
  slice: PiSlice;
  chainId: string | null;
  regionId: string | null;
  categoryId: string | null;
  kmNumber: number | null;
  pi: number | null;
  found: number;
  total: number;
  analog: number;
  ourTurnover: number;
  competitorTurnover: number;
}

/** PI по формуле справочника и счётчики покрытия в каждом разрезе. */
export function piItems(
  rows: readonly PiRow[],
  piFormula: CompiledFormula,
): PiItem[] {
  const values = (formula: CompiledFormula) =>
    new Map(
      metricSlices(formula, rows, PI_SLICES).map((slice) => [
        sliceKey(slice),
        slice.value,
      ]),
    );
  const counters = {
    found: values(COUNTERS.found),
    total: values(COUNTERS.total),
    analog: values(COUNTERS.analog),
    ourTurnover: values(COUNTERS.ourTurnover),
    competitorTurnover: values(COUNTERS.competitorTurnover),
  };
  return metricSlices(piFormula, rows, PI_SLICES).map((slice) => {
    const key = sliceKey(slice);
    const count = (map: Map<string, number | null>) => map.get(key) ?? 0;
    return {
      slice: SLICE_OF.get(slice.dimensions.join()) ?? PiSlice.Chain,
      chainId: slice.chainId,
      regionId: slice.regionId,
      categoryId: slice.categoryId,
      kmNumber: slice.kmNumber,
      pi: slice.value,
      found: count(counters.found),
      total: count(counters.total),
      analog: count(counters.analog),
      ourTurnover: count(counters.ourTurnover),
      competitorTurnover: count(counters.competitorTurnover),
    };
  });
}

function sliceKey(slice: MetricSlice): string {
  return [
    slice.dimensions.join(),
    slice.chainId,
    slice.regionId,
    slice.skuId,
    slice.categoryId,
    slice.kmNumber,
  ].join('|');
}
