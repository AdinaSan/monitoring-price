import { parseWeek, weekValue, type WeekOption } from "./week";

/** Значение выбора «последняя неделя»: сервер сам берёт последнюю неделю со сборами в регионах. */
export const WEEK_LATEST = "latest";
/** «Как в виджете»: длина ряда — из настроек каждого виджета. */
export const TREND_OWN = "own";
/** Период графиков, недель. */
export const TREND_WEEKS = [4, 12, 26, 52] as const;

const PARAM = { week: "week", trend: "trend" } as const;

/** Период «Графиков и виджетов»: неделя сборов и длина рядов; `null` — не выбрано. */
export interface DashboardPeriod {
  week: WeekOption | null;
  trendWeeks: number | null;
}

export function readPeriod(params: URLSearchParams): DashboardPeriod {
  const trend = params.get(PARAM.trend);
  return {
    week: parseWeek(params.get(PARAM.week)),
    trendWeeks: TREND_WEEKS.find((weeks) => String(weeks) === trend) ?? null,
  };
}

/** Новый адрес: значения по умолчанию не пишутся, чужие параметры (регион шапки) остаются. */
export function writePeriod(
  previous: URLSearchParams,
  patch: Partial<DashboardPeriod>,
): URLSearchParams {
  const { week, trendWeeks } = { ...readPeriod(previous), ...patch };
  const next = new URLSearchParams(previous);
  next.delete(PARAM.week);
  next.delete(PARAM.trend);
  if (week) next.set(PARAM.week, weekValue(week));
  if (trendWeeks !== null) next.set(PARAM.trend, String(trendWeeks));
  return next;
}
