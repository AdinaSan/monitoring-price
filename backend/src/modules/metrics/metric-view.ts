import type { MetricFormat, MetricLevel } from '../../common/enums';
import type { StandardMetric } from './defaults/standard-metrics';
import type { Metric } from './dto/metric.dto';
import { compileFormula } from './formula';
import type { MetricRecord, MetricValues } from './metrics.repository';

/** Изменяемые поля метрики в действующем виде. */
export type MetricEditable = Pick<
  Metric,
  'name' | 'formula' | 'format' | 'decimals' | 'level'
>;

/** Действующая метрика: правки офиса поверх значений по умолчанию. */
export function metricView(
  def: StandardMetric | undefined,
  row: MetricRecord | undefined,
): Metric {
  const editable = editableOf(def, row);
  return {
    code: def?.code ?? row?.code ?? '',
    ...editable,
    is_standard: def !== undefined,
    is_customized: def !== undefined && row !== undefined && isCustomized(row),
    default_formula: def?.formula ?? null,
    fields: [...compileFormula(editable.formula).fields],
    version: row?.version ?? 1,
    updated_at: row?.updatedAt.toISOString() ?? null,
  };
}

function editableOf(
  def: StandardMetric | undefined,
  row: MetricRecord | undefined,
): MetricEditable {
  return {
    name: {
      ru: row?.nameRu ?? def?.name.ru ?? '',
      uz: row?.nameUz ?? def?.name.uz ?? '',
      en: row?.nameEn ?? def?.name.en ?? '',
    },
    formula: row?.formula ?? def?.formula ?? '',
    format: pick<MetricFormat>(row?.format, def?.format),
    decimals: row?.decimals ?? def?.decimals ?? 0,
    level: pick<MetricLevel>(row?.level, def?.level),
  };
}

function pick<T>(override: T | null | undefined, fallback: T | undefined): T {
  const value = override ?? fallback;
  if (value === undefined)
    throw new Error('Metric without a value and a default');
  return value;
}

function isCustomized(row: MetricRecord): boolean {
  return [
    row.nameRu,
    row.nameUz,
    row.nameEn,
    row.formula,
    row.format,
    row.decimals,
    row.level,
  ].some((value) => value !== null);
}

/**
 * Значения для БД. У стандартной метрики поле, равное значению по умолчанию, хранится как `null` —
 * обновится вместе с кодом.
 */
export function storedValues(
  def: StandardMetric | undefined,
  code: string,
  next: MetricEditable,
): Omit<MetricValues, 'version'> {
  const keep = <T>(value: T, fallback: T | undefined): T | null =>
    def !== undefined && value === fallback ? null : value;
  return {
    code,
    isStandard: def !== undefined,
    nameRu: keep(next.name.ru, def?.name.ru),
    nameUz: keep(next.name.uz, def?.name.uz),
    nameEn: keep(next.name.en, def?.name.en),
    formula: keep(next.formula, def?.formula),
    format: keep(next.format, def?.format),
    decimals: keep(next.decimals, def?.decimals),
    level: keep(next.level, def?.level),
  };
}

/** Что поменялось — для журнала аудита. */
export function metricDiff(
  before: MetricEditable,
  after: MetricEditable,
): Record<string, { old: unknown; new: unknown }> {
  const diff: Record<string, { old: unknown; new: unknown }> = {};
  for (const field of [
    'name',
    'formula',
    'format',
    'decimals',
    'level',
  ] as const) {
    if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) {
      diff[field] = { old: before[field], new: after[field] };
    }
  }
  return diff;
}
