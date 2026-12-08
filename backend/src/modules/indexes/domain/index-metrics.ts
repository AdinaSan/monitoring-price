import type { CompiledFormula } from '../../metrics/formula';
import type { ActiveMetric } from '../../metrics/metrics.service';
import type { ComparisonFormulas, IndexFormulas } from './index-items';
import type { MedianFormulas } from './market-median';

/** Коды стандартных метрик справочника, на которых считаются индексы (Q-48). */
export enum IndexMetric {
  Pi = 'pi',
  AnalogShare = 'analog_share',
  MarketMedian = 'market_median',
  MinPrice = 'min_price',
  MaxPrice = 'max_price',
  PiMedian = 'pi_median',
  Cheaper = 'cheaper_count',
  Pricier = 'pricier_count',
  Equal = 'equal_count',
}

export type ActiveMetrics = ReadonlyMap<string, ActiveMetric>;

/** Метрика справочника; стандартные метрики есть всегда (их нельзя удалить, только сбросить). */
export function metricOf(
  metrics: ActiveMetrics,
  code: IndexMetric,
): ActiveMetric {
  const metric = metrics.get(code);
  if (metric === undefined)
    throw new Error(`Standard metric ${code} is missing`);
  return metric;
}

function formulaOf(metrics: ActiveMetrics, code: IndexMetric): CompiledFormula {
  return metricOf(metrics, code).formula;
}

export function indexFormulas(metrics: ActiveMetrics): IndexFormulas {
  return {
    pi: formulaOf(metrics, IndexMetric.Pi),
    analogShare: formulaOf(metrics, IndexMetric.AnalogShare),
  };
}

export function comparisonFormulas(
  metrics: ActiveMetrics,
): IndexFormulas & ComparisonFormulas {
  return {
    ...indexFormulas(metrics),
    cheaper: formulaOf(metrics, IndexMetric.Cheaper),
    pricier: formulaOf(metrics, IndexMetric.Pricier),
    equal: formulaOf(metrics, IndexMetric.Equal),
  };
}

export function medianFormulas(metrics: ActiveMetrics): MedianFormulas {
  return {
    median: formulaOf(metrics, IndexMetric.MarketMedian),
    min: formulaOf(metrics, IndexMetric.MinPrice),
    max: formulaOf(metrics, IndexMetric.MaxPrice),
    piMedian: formulaOf(metrics, IndexMetric.PiMedian),
  };
}
