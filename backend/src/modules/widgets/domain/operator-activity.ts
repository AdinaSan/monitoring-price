import { roundTo } from '../../analytics/domain/numbers';
import { percent } from '../../dashboard/domain/progress';
import { OperatorRatingSort } from '../widget.enums';

/** Отмеченные строки оператора в волнах (из SQL). */
export interface OperatorRows {
  operatorId: string;
  fullName: string;
  rows: number;
  withWarnings: number;
  stores: number;
}

/** Замечания офиса по строкам оператора (из SQL): разные строки. */
export interface OperatorEvents {
  operatorId: string;
  /** Возвращено на доработку. */
  returned: number;
  /** Поправлено офисом (правка цены при проверке). */
  corrected: number;
  /** Строк с возвратом или правкой. */
  errors: number;
}

/** Визиты оператора в маркеты волн (из SQL). */
export interface OperatorVisits {
  operatorId: string;
  fullName: string;
  visits: number;
  minutes: number;
}

export interface OperatorActivity {
  operator: { id: string; fullName: string };
  rows: number;
  withWarnings: number;
  stores: number;
  visits: number;
  averageVisitMinutes: number | null;
  returned: number;
  corrected: number;
  errors: number;
  /** Доля строк с предупреждением, %. */
  warningPercent: number | null;
  /** Доля строк, возвращённых или поправленных офисом, %. */
  errorPercent: number | null;
}

const NO_EVENTS = { returned: 0, corrected: 0, errors: 0 };

/** Сводит строки, замечания и визиты по оператору (оператор без строк, но с визитами — тоже). */
export function mergeOperatorActivity(
  rows: readonly OperatorRows[],
  events: readonly OperatorEvents[],
  visits: readonly OperatorVisits[],
): OperatorActivity[] {
  const eventsOf = new Map(events.map((item) => [item.operatorId, item]));
  const visitsOf = new Map(visits.map((item) => [item.operatorId, item]));
  const rowsOf = new Map(rows.map((item) => [item.operatorId, item]));
  const names = new Map<string, string>();
  for (const item of [...rows, ...visits])
    names.set(item.operatorId, item.fullName);
  return [...names].map(([id, fullName]) => {
    const row = rowsOf.get(id);
    const visit = visitsOf.get(id);
    const event = eventsOf.get(id) ?? NO_EVENTS;
    const total = row?.rows ?? 0;
    return {
      operator: { id, fullName },
      rows: total,
      withWarnings: row?.withWarnings ?? 0,
      stores: row?.stores ?? 0,
      visits: visit?.visits ?? 0,
      averageVisitMinutes:
        visit === undefined || visit.visits === 0
          ? null
          : roundTo(visit.minutes / visit.visits, 0),
      returned: event.returned,
      corrected: event.corrected,
      errors: event.errors,
      warningPercent: percent(row?.withWarnings ?? 0, total),
      errorPercent: percent(event.errors, total),
    };
  });
}

/** Сравнение для сортировки: null — в конец. */
function ascending(a: number | null, b: number | null): number {
  if (a === null || b === null)
    return (a === null ? 1 : 0) - (b === null ? 1 : 0);
  return a - b;
}

const SORTS: Record<
  OperatorRatingSort,
  (a: OperatorActivity, b: OperatorActivity) => number
> = {
  [OperatorRatingSort.Rows]: (a, b) => b.rows - a.rows,
  [OperatorRatingSort.Stores]: (a, b) => b.stores - a.stores || b.rows - a.rows,
  [OperatorRatingSort.Speed]: (a, b) =>
    ascending(a.averageVisitMinutes, b.averageVisitMinutes) || b.rows - a.rows,
  [OperatorRatingSort.Quality]: (a, b) =>
    ascending(a.errorPercent, b.errorPercent) || b.rows - a.rows,
};

/** «Рейтинг операторов»: по выбранному показателю, затем по ФИО. */
export function rankOperators(
  activity: readonly OperatorActivity[],
  sort: OperatorRatingSort,
  limit: number,
): OperatorActivity[] {
  return [...activity]
    .sort(
      (a, b) =>
        SORTS[sort](a, b) ||
        a.operator.fullName.localeCompare(b.operator.fullName),
    )
    .slice(0, limit);
}

/** «Качество ввода»: только операторы с отмеченными строками, больше ошибок — выше. */
export function qualityRanking(
  activity: readonly OperatorActivity[],
  limit: number,
): OperatorActivity[] {
  return activity
    .filter((item) => item.rows > 0)
    .sort(
      (a, b) =>
        ascending(b.errorPercent, a.errorPercent) ||
        ascending(b.warningPercent, a.warningPercent) ||
        b.rows - a.rows ||
        a.operator.fullName.localeCompare(b.operator.fullName),
    )
    .slice(0, limit);
}

export interface QualityTotals {
  rows: number;
  withWarnings: number;
  returned: number;
  corrected: number;
  errors: number;
  warningPercent: number | null;
  errorPercent: number | null;
}

/** Итог «Качества ввода» по всем операторам волны. */
export function qualityTotals(
  activity: readonly OperatorActivity[],
): QualityTotals {
  const sum = (pick: (item: OperatorActivity) => number) =>
    activity.reduce((total, item) => total + pick(item), 0);
  const rows = sum((item) => item.rows);
  const withWarnings = sum((item) => item.withWarnings);
  const errors = sum((item) => item.errors);
  return {
    rows,
    withWarnings,
    returned: sum((item) => item.returned),
    corrected: sum((item) => item.corrected),
    errors,
    warningPercent: percent(withWarnings, rows),
    errorPercent: percent(errors, rows),
  };
}
