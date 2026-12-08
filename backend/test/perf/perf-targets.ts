/**
 * Цели скорости ТЗ §12: сохранение строки — до 1 с, список SKU — до 2 с, экспорт волны —
 * до 1 минуты. Для экранов админки цели в ТЗ нет — ориентир как у списка SKU (2 с).
 */
export interface PerfTargets {
  rowSaveMs: number;
  skuListMs: number;
  adminListMs: number;
  exportMs: number;
}

export const PERF_TARGETS: PerfTargets = {
  rowSaveMs: 1_000,
  skuListMs: 2_000,
  adminListMs: 2_000,
  exportMs: 60_000,
};
