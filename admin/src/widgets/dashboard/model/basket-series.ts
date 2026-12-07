/** Классы цвета серий графика: токены `chart-1…3` (First Price · SKVI · KVI); корзин больше — цвета повторяются. */
const SERIES_CLASSES = ["bg-chart-1", "bg-chart-2", "bg-chart-3"] as const;

/** Цвет корзины на графике по её месту среди корзин недели. */
export function seriesClass(index: number): string {
  return SERIES_CLASSES[index % SERIES_CLASSES.length] ?? SERIES_CLASSES[0];
}
