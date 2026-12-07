import type {
  CreateMetricRequest,
  FormulaCatalog,
  FormulaCheck,
  Metric,
  MetricPreview,
  MetricPreviewRequest,
  UpdateMetricRequest,
} from "./types-metrics";

/** Метрики и формулы (`Admin · Settings · Metrics`, право `settings.manage`). */
export interface MetricsApi {
  /** `GET /admin/metrics`: стандартные метрики по порядку ТЗ, затем свои по дате создания. */
  listMetrics: () => Promise<Metric[]>;
  /** `GET /admin/metrics/catalog`: поля и функции с подсказками на 3 языках. */
  getFormulaCatalog: () => Promise<FormulaCatalog>;
  /** `POST /admin/metrics/check`: всегда 200, причина и позиция ошибки — в теле. */
  checkFormula: (formula: string) => Promise<FormulaCheck>;
  /** `POST /admin/metrics`: 409 `METRIC_CODE_TAKEN`, 422 `METRIC_FORMULA_INVALID`. */
  createMetric: (body: CreateMetricRequest) => Promise<Metric>;
  /** `PATCH /admin/metrics/{code}`: смена формулы повышает `version`; уровень стандартной — 422. */
  updateMetric: (code: string, body: UpdateMetricRequest) => Promise<Metric>;
  /** `POST /admin/metrics/{code}/reset`: только стандартная; своя — 409 `CONFLICT`. */
  resetMetric: (code: string) => Promise<Metric>;
  /** `DELETE /admin/metrics/{code}`: только своя; стандартная — 409 `CONFLICT`. */
  deleteMetric: (code: string) => Promise<void>;
  /** `POST /admin/metrics/preview`: значения (в том числе несохранённой) формулы на данных волны. */
  previewMetric: (body: MetricPreviewRequest) => Promise<MetricPreview>;
}
