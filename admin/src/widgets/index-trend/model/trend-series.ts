import type { IndexTrend } from "@/shared/api";

/** Цвета серий тренда — токены дизайн-системы; первые три — графиковые `chart-*`, дальше — палитры токенов. */
export const SERIES_COLORS = [
  "var(--chart-1)",
  "var(--suggestion-50)",
  "var(--other-50)",
  "var(--question-20)",
  "var(--neutral-variant-40)",
  "var(--chart-3)",
  "var(--negative-50)",
] as const;

export interface TrendSeries {
  /** Ключ серии в данных графика и в CSS-переменной: `s0`, `s1`… (id сети не годится в имя переменной). */
  key: string;
  chainId: string | null;
  color: string;
}

export interface TrendDatum {
  /** Неделя точки `2026-49`: подпись «В49» на стыке лет может повториться. */
  key: string;
  label: string;
  number: number;
  imported: boolean;
  /** PI по ключу серии; `null` — у сети в этой волне ничего не найдено. */
  values: Record<string, number | null>;
}

/** Серии (по сетям) и точки (по неделям) для графика тренда. */
export function trendSeries(
  trend: IndexTrend,
  weekLabel: (number: number) => string,
): { series: TrendSeries[]; data: TrendDatum[] } {
  const chainIds = [...new Set(trend.items.map((item) => item.chain_id))];
  const series = chainIds.map((chainId, index) => ({
    key: `s${String(index)}`,
    chainId,
    color: SERIES_COLORS[index % SERIES_COLORS.length] ?? SERIES_COLORS[0],
  }));
  const data = trend.points.map((point) => {
    const values: Record<string, number | null> = {};
    for (const line of series) {
      const item = trend.items.find(
        (entry) =>
          entry.chain_id === line.chainId &&
          entry.iso_year === point.iso_year &&
          entry.number === point.number,
      );
      values[line.key] = item?.pi ?? null;
    }
    return {
      key: `${String(point.iso_year)}-${String(point.number)}`,
      label: weekLabel(point.number),
      number: point.number,
      imported: point.source === "imported",
      values,
    };
  });
  return { series, data };
}

/** Шаг делений оси PI: 0,05 — подписи ровные (0,90 · 0,95 · 1,00), а не 0,94 · 0,99. */
const TICK_STEP = 0.05;
const PARITY = 1;

/** Деления оси PI с шагом 0,05, захватывая все значения и паритет 1,00. */
export function piTicks(data: readonly TrendDatum[]): number[] {
  const values = data.flatMap((point) =>
    Object.values(point.values).filter((value): value is number => value !== null),
  );
  const low = Math.floor(Math.min(PARITY, ...values) / TICK_STEP);
  const high = Math.ceil(Math.max(PARITY, ...values) / TICK_STEP);
  const ticks: number[] = [];
  for (let step = low; step <= high; step += 1) ticks.push(step * TICK_STEP);
  return ticks;
}

/** Есть ли в ответе хоть один посчитанный PI: недели без него дали бы пустые оси. */
export function hasTrendValues(trend: Pick<IndexTrend, "items"> | undefined): boolean {
  return trend?.items.some((item) => item.pi !== null) ?? false;
}

/** Единственная неделя с PI — вместо графика показываем её числами; недель больше — `null`. */
export function singlePoint(data: readonly TrendDatum[]): TrendDatum | null {
  const filled = data.filter((point) =>
    Object.values(point.values).some((value) => value !== null),
  );
  return filled.length === 1 ? (filled[0] ?? null) : null;
}
