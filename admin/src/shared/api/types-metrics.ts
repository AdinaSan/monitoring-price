import type { components } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Настройки → Метрики и формулы» (`Admin · Settings · Metrics`): типы — из сгенерированной схемы. */
export type Metric = Schemas["Metric"];
export type MetricName = Schemas["MetricName"];
export type FormulaCatalog = Schemas["FormulaCatalog"];
export type FormulaCheck = Schemas["FormulaCheck"];
export type FormulaIssue = Schemas["FormulaIssue"];
export type CreateMetricRequest = Schemas["CreateMetricRequest"];
export type UpdateMetricRequest = Schemas["UpdateMetricRequest"];
export type MetricPreviewRequest = Schemas["MetricPreviewRequest"];
export type MetricPreview = Schemas["MetricPreview"];
export type MetricPreviewItem = MetricPreview["items"][number];

export type MetricFormat = Metric["format"];
export type MetricLevel = Metric["level"];
export type FormulaIssueCode = FormulaIssue["issue"];
export type FormulaFieldName = Metric["fields"][number];

export const METRIC_FORMATS = [
  "number",
  "percent",
  "sum",
] as const satisfies readonly MetricFormat[];

export const METRIC_LEVELS = [
  "sku",
  "competitor",
  "basket",
  "category",
  "km",
  "region",
  "wave",
] as const satisfies readonly MetricLevel[];

export const FORMULA_ISSUES = [
  "empty",
  "too_long",
  "unexpected_character",
  "unexpected_token",
  "unexpected_end",
  "unknown_name",
  "unknown_function",
  "argument_count",
  "field_outside_aggregate",
  "nested_aggregate",
  "no_aggregate",
  "too_deep",
] as const satisfies readonly FormulaIssueCode[];

/** Границы полей метрики из контракта (`CreateMetricRequest`). */
export const METRIC_CODE_PATTERN = /^[a-z][a-z0-9_]{1,48}$/;
export const METRIC_NAME_MAX_LENGTH = 100;
export const METRIC_DECIMALS_MAX = 6;
export const FORMULA_MAX_LENGTH = 2000;
