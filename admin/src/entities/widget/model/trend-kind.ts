export interface TrendSeries {
  key: string;
  name: string;
  values: readonly (number | null)[];
}

/**
 * Как показать ряд по неделям: `single` — цены есть только за одну неделю, графика ещё нет; `panels` —
 * линии на очень разных высотах, каждой своя шкала; `chart` — общий график.
 */
export type TrendKind = "single" | "panels" | "chart";

/** Во сколько раз одна линия выше другой, чтобы на общей шкале обе стали плоскими. */
const SCALE_RATIO = 3;

export const lastValue = (values: readonly (number | null)[]): number | null =>
  values.findLast((value) => value !== null) ?? null;

export function trendKind(series: readonly TrendSeries[]): TrendKind {
  const weeks = new Set(
    series.flatMap((item) => item.values.flatMap((value, week) => (value === null ? [] : [week]))),
  );
  if (weeks.size <= 1) return "single";
  const levels = series
    .map((item) => lastValue(item.values))
    .filter((value): value is number => value !== null && value > 0);
  return levels.length > 1 && Math.max(...levels) / Math.min(...levels) >= SCALE_RATIO
    ? "panels"
    : "chart";
}
