import type {
  DashboardCollectionDay,
  DashboardRegionProgress,
  DashboardRowProgress,
  DashboardSummary,
  WaveStatusCounts,
} from "../types";
import { MOCK_TODAY } from "./baskets-state";
import { addDays } from "./monitoring-rows";
import type { MockTask, MockWave } from "./monitoring-types";
import { MOCK_REGIONS } from "./seed";

const PERCENT = 100;
const DAY_MS = 86_400_000;
const DECIMAL_STEP = 10;

/** Метрика «Покрытие цен» справочника метрик (код `coverage`, Q-41). */
const COVERAGE_METRIC = {
  code: "coverage",
  name: { ru: "Покрытие цен", uz: "Narx qamrovi", en: "Price coverage" },
  format: "percent",
  decimals: 1,
  version: 1,
} as const;

/** Доля 0…1: так сервер отдаёт метрики формата `percent`. */
const shareOf = (part: number, total: number): number | null => (total === 0 ? null : part / total);

export const percentOf = (part: number, total: number): number | null =>
  total === 0 ? null : Math.round((part / total) * PERCENT * DECIMAL_STEP) / DECIMAL_STEP;

export function countTasks(tasks: readonly MockTask[]): WaveStatusCounts {
  const counts: WaveStatusCounts = {
    total: tasks.length,
    not_started: 0,
    in_progress: 0,
    collected: 0,
    rework: 0,
    approved: 0,
    not_collected: 0,
  };
  for (const task of tasks) counts[task.status] += 1;
  return counts;
}

export function countRows(tasks: readonly MockTask[]): DashboardRowProgress {
  const progress: DashboardRowProgress = {
    total: 0,
    not_marked: 0,
    marked: 0,
    attention: 0,
    rework: 0,
    office_checked: 0,
    with_warnings: 0,
  };
  for (const row of tasks.flatMap((task) => task.rows)) {
    progress.total += 1;
    if (row.status === "not_marked") progress.not_marked += 1;
    else progress.marked += 1;
    if (row.status === "attention") progress.attention += 1;
    if (row.status === "rework") progress.rework += 1;
    if (row.status === "office_checked") progress.office_checked += 1;
    if (row.warnings.length > 0 && row.status !== "not_marked") progress.with_warnings += 1;
  }
  return progress;
}

function regionsProgress(tasks: readonly MockTask[]): DashboardRegionProgress[] {
  return MOCK_REGIONS.flatMap((region) => {
    const own = tasks.filter((task) => task.regionId === region.id);
    if (own.length === 0) return [];
    const rows = countRows(own);
    return [
      {
        region,
        tasks: countTasks(own),
        stores: new Set(own.map((task) => task.store.id)).size,
        rows,
        progress_percent: percentOf(rows.marked, rows.total),
        price_coverage: shareOf(rows.marked, rows.total),
      },
    ];
  });
}

/** Дни от старта волны до последнего дня срока сбора (но не раньше «сегодня» для идущей волны). */
function collectionDays(
  tasks: readonly MockTask[],
  waves: readonly MockWave[],
): DashboardCollectionDay[] {
  const first = waves.map((wave) => wave.startsAt.slice(0, 10)).sort()[0];
  const lastMs = Math.max(...waves.map((wave) => Date.parse(wave.endsAt) - 1));
  if (!first) return [];
  const lastDay = new Date(lastMs).toISOString().slice(0, 10);
  const span = Math.round(
    (Date.parse(`${lastDay}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / DAY_MS,
  );
  return Array.from({ length: span + 1 }, (_, offset): DashboardCollectionDay => {
    const date = addDays(first, offset);
    const perBasket = new Map<string, number>();
    for (const wave of waves) {
      const rows = tasks
        .filter((task) => task.waveId === wave.id)
        .flatMap((task) => task.rows)
        .filter((row) => row.enteredAt !== null && dayInTashkent(row.enteredAt) === date);
      if (rows.length > 0) {
        perBasket.set(wave.basket.id, (perBasket.get(wave.basket.id) ?? 0) + rows.length);
      }
    }
    const byBasket = [...perBasket].map(([basket_id, rows]) => ({ basket_id, rows }));
    return {
      date,
      is_today: date === MOCK_TODAY,
      is_future: date > MOCK_TODAY,
      total: byBasket.reduce((sum, item) => sum + item.rows, 0),
      by_basket: byBasket,
    };
  });
}

/** День по Asia/Tashkent (UTC+5). */
export function dayInTashkent(iso: string): string {
  const tashkentOffsetMs = 5 * 3_600_000;
  return new Date(Date.parse(iso) + tashkentOffsetMs).toISOString().slice(0, 10);
}

/** Сводка дашборда по заданиям недели. */
export function buildSummary(
  tasks: readonly MockTask[],
  waves: readonly MockWave[],
  regionId: string | null,
): Omit<DashboardSummary, "wave"> {
  const rows = countRows(tasks);
  const days = collectionDays(tasks, waves);
  return {
    region_id: regionId,
    tasks: countTasks(tasks),
    stores: new Set(tasks.map((task) => task.store.id)).size,
    rows,
    progress_percent: percentOf(rows.marked, rows.total),
    price_coverage: { ...COVERAGE_METRIC, value: shareOf(rows.marked, rows.total) },
    regions: regionsProgress(tasks),
    collection: {
      checked_total: rows.marked,
      checked_today: days.find((day) => day.is_today)?.total ?? 0,
      days,
    },
  };
}
