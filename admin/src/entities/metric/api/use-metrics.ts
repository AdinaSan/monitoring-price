import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type CreateMetricRequest,
  type FormulaCheck,
  type Metric,
  type MetricPreview,
  type MetricPreviewRequest,
  type UpdateMetricRequest,
} from "@/shared/api";

export const metricKeys = {
  all: ["metrics"] as const,
  list: ["metrics", "list"] as const,
  catalog: ["metrics", "catalog"] as const,
  check: (formula: string) => ["metrics", "check", formula] as const,
  waves: ["metrics", "waves"] as const,
};

/** Сколько последних волн предлагаем для предпросмотра (максимум страницы API). */
const PREVIEW_WAVES_LIMIT = 100;

/** Стандартные и свои метрики (`GET /admin/metrics`). */
export function useMetrics() {
  return useQuery({ queryKey: metricKeys.list, queryFn: () => adminApi.listMetrics() });
}

/** Поля и функции формул с подсказками (`GET /admin/metrics/catalog`); справочник меняется редко. */
export function useFormulaCatalog() {
  return useQuery({
    queryKey: metricKeys.catalog,
    queryFn: () => adminApi.getFormulaCatalog(),
    staleTime: Infinity,
  });
}

/** Проверка формулы по мере ввода (`POST /admin/metrics/check`); пустую формулу не шлём. */
export function useFormulaCheck(formula: string) {
  return useQuery<FormulaCheck>({
    queryKey: metricKeys.check(formula),
    queryFn: () => adminApi.checkFormula(formula),
    enabled: formula.trim() !== "",
    staleTime: Infinity,
  });
}

/** Волны для предпросмотра формулы, новые первыми (`GET /admin/waves`). */
export function usePreviewWaves() {
  return useQuery({
    queryKey: metricKeys.waves,
    queryFn: () => adminApi.listWaves({ page: 1, page_size: PREVIEW_WAVES_LIMIT }),
  });
}

function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: metricKeys.list });
}

export function useCreateMetric() {
  const invalidate = useInvalidate();
  return useMutation<Metric, Error, CreateMetricRequest>({
    mutationFn: (body) => adminApi.createMetric(body),
    onSuccess: invalidate,
  });
}

export function useUpdateMetric() {
  const invalidate = useInvalidate();
  return useMutation<Metric, Error, { code: string; body: UpdateMetricRequest }>({
    mutationFn: ({ code, body }) => adminApi.updateMetric(code, body),
    onSuccess: invalidate,
  });
}

/** Возвращает стандартную метрику к значениям из ТЗ. */
export function useResetMetric() {
  const invalidate = useInvalidate();
  return useMutation<Metric, Error, string>({
    mutationFn: (code) => adminApi.resetMetric(code),
    onSuccess: invalidate,
  });
}

export function useDeleteMetric() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (code: string) => adminApi.deleteMetric(code),
    onSuccess: invalidate,
  });
}

/** Предпросмотр формулы на волне; запускается кнопкой, а не при каждом вводе. */
export function usePreviewMetric() {
  return useMutation<MetricPreview, Error, MetricPreviewRequest>({
    mutationFn: (body) => adminApi.previewMetric(body),
  });
}
