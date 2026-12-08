import { formatDate, formatNumber, type Locale } from "@pm/i18n";
import type { AnalyticsWeek } from "@/shared/api";

const THOUSAND = 1000;

/** Цвет полосы — только токены дизайн-системы. */
export const BAR_TONE = {
  chart1: "bg-chart-1",
  chart2: "bg-chart-2",
  chart3: "bg-chart-3",
  promo: "bg-sku-promo-fg",
  up: "bg-delta-up",
  down: "bg-delta-down",
  warning: "bg-sku-warning-fg",
} as const;
export type BarTone = keyof typeof BAR_TONE;
export const DEFAULT_BAR_TONE: BarTone = "chart2";

/** Цвета серий графиков — токены (макет: Сеть А · Б · В), дальше — ink и нейтральный. */
const SERIES_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--ink)",
  "var(--neutral-60)",
] as const;

export function seriesColor(index: number): string {
  return SERIES_COLORS[index % SERIES_COLORS.length] ?? SERIES_COLORS[0];
}

/** Доля значения от максимума по модулю (для длины полос). */
export function ratioOf(value: number | null, values: readonly (number | null)[]): number {
  const peak = Math.max(0, ...values.map((item) => Math.abs(item ?? 0)));
  return peak === 0 || value === null ? 0 : Math.abs(value) / peak;
}

/** Подписи недель оси X: дата начала недели («2 ноя»). */
export function weekLabels(weeks: readonly AnalyticsWeek[], locale: Locale): string[] {
  return weeks.map((week) => formatDate(week.starts_at, locale));
}

/** Короткая подпись оси цен: тысячи без валюты («24»). */
export function thousandsTick(locale: Locale) {
  return (value: number) => formatNumber(value / THOUSAND, locale);
}
