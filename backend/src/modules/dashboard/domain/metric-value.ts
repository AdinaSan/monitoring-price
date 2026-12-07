import { evaluateFormula, type FormulaRow } from '../../metrics/formula';
import type { ActiveMetric } from '../../metrics/metrics.service';
import type { MetricValue } from '../dto/dashboard-common.dto';

/** Метрика справочника и посчитанное значение → ответ API. */
export function toMetricValue(
  { metric }: ActiveMetric,
  value: number | null,
): MetricValue {
  return {
    code: metric.code,
    name: metric.name,
    format: metric.format,
    decimals: metric.decimals,
    version: metric.version,
    value,
  };
}

/** Метрика по строкам (нет строк — `value = null`); `null` — метрики нет в справочнике. */
export function metricValueOf(
  metric: ActiveMetric | undefined,
  rows: readonly FormulaRow[],
): MetricValue | null {
  if (metric === undefined) return null;
  return toMetricValue(
    metric,
    rows.length === 0 ? null : evaluateFormula(metric.formula, rows),
  );
}
