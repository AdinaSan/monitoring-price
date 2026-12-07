import type { Locale } from "@pm/i18n";
import type { FormulaCatalog, Metric, MetricName } from "@/shared/api";

/** Название метрики на языке интерфейса; пустой перевод — русское. */
export function metricName(source: { name: MetricName }, locale: Locale): string {
  const byLocale = source.name[locale];
  return byLocale === "" ? source.name.ru : byLocale;
}

/** Подсказка поля или функции на языке интерфейса. */
export function hintText(hint: MetricName, locale: Locale): string {
  return hint[locale] === "" ? hint.ru : hint[locale];
}

export type FormulaField = FormulaCatalog["fields"][number];
export type FormulaFunction = FormulaCatalog["functions"][number];

/** Стандартные метрики в порядке ТЗ, затем свои — как в ответе API. */
export function splitMetrics(metrics: readonly Metric[]): {
  standard: Metric[];
  custom: Metric[];
} {
  return {
    standard: metrics.filter((metric) => metric.is_standard),
    custom: metrics.filter((metric) => !metric.is_standard),
  };
}
