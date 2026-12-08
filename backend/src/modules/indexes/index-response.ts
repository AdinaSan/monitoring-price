import type { ActiveMetrics } from './domain/index-metrics';
import { IndexMetric, metricOf } from './domain/index-metrics';
import type { IndexItem } from './domain/index-items';
import type { RowsOptions } from './index-rows.service';

/* Общие части ответов индексов: фильтры запроса, формула `pi`, значения PI в разрезе. */

export function optionsOf(query: {
  official: boolean;
  exact_only: boolean;
  region_id?: string;
}): RowsOptions {
  return {
    official: query.official,
    exactOnly: query.exact_only,
    regionId: query.region_id,
  };
}

export function appliedOf(options: RowsOptions): {
  official: boolean;
  exact_only: boolean;
  region_id: string | null;
} {
  return {
    official: options.official,
    exact_only: options.exactOnly,
    region_id: options.regionId ?? null,
  };
}

export function formulaOf(metrics: ActiveMetrics): {
  formula: string;
  formula_version: number;
} {
  const pi = metricOf(metrics, IndexMetric.Pi).metric;
  return { formula: pi.formula, formula_version: pi.version };
}

export function valuesOf(item: IndexItem): {
  pi: number | null;
  found: number;
  total: number;
  analog: number;
  analog_share: number | null;
} {
  return {
    pi: item.pi,
    found: item.found,
    total: item.total,
    analog: item.analog,
    analog_share: item.analogShare,
  };
}
