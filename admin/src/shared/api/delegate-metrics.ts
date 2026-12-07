import type { ResolveApi } from "./delegate";
import type { MetricsApi } from "./metrics-api";

/** Делегат метрик и формул. */
export function delegateMetrics(resolve: ResolveApi): MetricsApi {
  return {
    listMetrics: async () => (await resolve()).listMetrics(),
    getFormulaCatalog: async () => (await resolve()).getFormulaCatalog(),
    checkFormula: async (formula) => (await resolve()).checkFormula(formula),
    createMetric: async (body) => (await resolve()).createMetric(body),
    updateMetric: async (code, body) => (await resolve()).updateMetric(code, body),
    resetMetric: async (code) => (await resolve()).resetMetric(code),
    deleteMetric: async (code) => (await resolve()).deleteMetric(code),
    previewMetric: async (body) => (await resolve()).previewMetric(body),
  };
}
