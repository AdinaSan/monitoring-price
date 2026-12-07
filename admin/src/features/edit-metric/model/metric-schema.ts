import type { TFunction } from "i18next";
import { z } from "zod";
import {
  FORMULA_MAX_LENGTH,
  METRIC_CODE_PATTERN,
  METRIC_DECIMALS_MAX,
  METRIC_FORMATS,
  METRIC_LEVELS,
  METRIC_NAME_MAX_LENGTH,
  type CreateMetricRequest,
  type Metric,
  type UpdateMetricRequest,
} from "@/shared/api";

export function metricSchema(t: TFunction, isCreate: boolean) {
  const name = z
    .string()
    .trim()
    .min(1, t("metrics.err_required"))
    .max(METRIC_NAME_MAX_LENGTH, t("metrics.err_name_long", { max: METRIC_NAME_MAX_LENGTH }));
  return z.object({
    code: isCreate
      ? z.string().trim().regex(METRIC_CODE_PATTERN, t("metrics.err_code"))
      : z.string(),
    name_ru: name,
    name_uz: name,
    name_en: name,
    formula: z
      .string()
      .trim()
      .min(1, t("metrics.err_required"))
      .max(FORMULA_MAX_LENGTH, t("metrics.err_formula_long", { max: FORMULA_MAX_LENGTH })),
    format: z.enum(METRIC_FORMATS),
    decimals: z
      .string()
      .trim()
      .refine(
        (value) => /^\d+$/.test(value) && Number(value) <= METRIC_DECIMALS_MAX,
        t("metrics.err_decimals", { max: METRIC_DECIMALS_MAX }),
      ),
    level: z.enum(METRIC_LEVELS),
  });
}

export type MetricFormValues = z.infer<ReturnType<typeof metricSchema>>;

/** Поля формы, к которым привязываются ошибки сервера. */
export const METRIC_FIELDS = [
  "code",
  "name_ru",
  "name_uz",
  "name_en",
  "formula",
  "format",
  "decimals",
  "level",
] as const satisfies readonly (keyof MetricFormValues)[];

export const EMPTY_METRIC: MetricFormValues = {
  code: "",
  name_ru: "",
  name_uz: "",
  name_en: "",
  formula: "",
  format: "number",
  decimals: "0",
  level: "competitor",
};

export function metricToValues(metric: Metric): MetricFormValues {
  return {
    code: metric.code,
    name_ru: metric.name.ru,
    name_uz: metric.name.uz,
    name_en: metric.name.en,
    formula: metric.formula,
    format: metric.format,
    decimals: String(metric.decimals),
    level: metric.level,
  };
}

export function valuesToCreate(values: MetricFormValues): CreateMetricRequest {
  return {
    code: values.code,
    name: { ru: values.name_ru, uz: values.name_uz, en: values.name_en },
    formula: values.formula,
    format: values.format,
    decimals: Number(values.decimals),
    level: values.level,
  };
}

/** Тело изменения: уровень стандартной метрики не отправляем (у неё он зафиксирован). */
export function valuesToUpdate(values: MetricFormValues, metric: Metric): UpdateMetricRequest {
  return {
    name: { ru: values.name_ru, uz: values.name_uz, en: values.name_en },
    formula: values.formula,
    format: values.format,
    decimals: Number(values.decimals),
    ...(metric.is_standard ? {} : { level: values.level }),
  };
}
