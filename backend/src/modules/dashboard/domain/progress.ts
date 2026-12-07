import { type MarketStatus, RowStatus } from '../../../common/enums';
import type { RowProgress } from '../dto/dashboard-summary.dto';

const PERCENT = 100;
/** Проценты прогресса — с одним знаком после запятой. */
const ONE_DECIMAL = 10;

export interface RowStatusCount {
  status: RowStatus;
  rows: number;
  withWarnings: number;
}

/** Строки по статусам → блок `rows` сводки. */
export function rowProgress(counts: readonly RowStatusCount[]): RowProgress {
  const of = (status: RowStatus) =>
    counts
      .filter((count) => count.status === status)
      .reduce((sum, count) => sum + count.rows, 0);
  const total = counts.reduce((sum, count) => sum + count.rows, 0);
  const notMarked = of(RowStatus.NotMarked);
  return {
    total,
    not_marked: notMarked,
    marked: total - notMarked,
    attention: of(RowStatus.Attention),
    rework: of(RowStatus.Rework),
    office_checked: of(RowStatus.OfficeChecked),
    with_warnings: counts.reduce((sum, count) => sum + count.withWarnings, 0),
  };
}

/** Доля отмеченных строк, %; `null` — строк нет. */
export function progressPercent(rows: RowProgress): number | null {
  return percent(rows.marked, rows.total);
}

/** `part / whole` в процентах с одним знаком; `null` при `whole = 0`. */
export function percent(part: number, whole: number): number | null {
  if (whole === 0) return null;
  return Math.round((part / whole) * PERCENT * ONE_DECIMAL) / ONE_DECIMAL;
}

/** Счётчики «статус → количество» из строк группировки. */
export function statusMap(
  counts: readonly { status: MarketStatus; tasks: number }[],
): Map<MarketStatus, number> {
  const map = new Map<MarketStatus, number>();
  for (const count of counts) {
    map.set(count.status, (map.get(count.status) ?? 0) + count.tasks);
  }
  return map;
}
