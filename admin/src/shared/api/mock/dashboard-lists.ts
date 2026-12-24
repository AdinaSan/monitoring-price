import type {
  AttentionMarketKind,
  DashboardAttention,
  DashboardAttentionMarket,
  DashboardAttentionRow,
  DashboardLive,
  DashboardMatrixRow,
} from "../types";
import { ATTENTION_MARKET_KINDS } from "../types";
import { byStore, MONITORING_NOW_MS } from "./monitoring-scope";
import type { MockTask, MockWave } from "./monitoring-types";

/** Таймаут блокировки без активности и напоминание — параметры системы `lock_timeout_minutes` / `lock_reminder_minutes`. */
export const MOCK_LOCK_TIMEOUT_MINUTES = 180;
export const MOCK_LOCK_REMINDER_MINUTES = 15;
const MINUTE_MS = 60_000;
export const DEFAULT_ATTENTION_LIMIT = 10;

function waveOf(waves: readonly MockWave[], task: MockTask): MockWave {
  const wave = waves.find((item) => item.id === task.waveId);
  if (!wave) throw new Error("Задание без сбора");
  return wave;
}

export const basketRef = (wave: MockWave) => ({
  id: wave.basket.id,
  code: wave.basket.code,
  name: wave.basket.name,
});

/** Строки матрицы: маркет и его задания по волнам недели (в порядке колонок). */
export function buildMatrix(tasks: readonly MockTask[], waves: readonly MockWave[]) {
  const stores = new Map<string, MockTask[]>();
  const column = new Map(waves.map((wave, index) => [wave.id, index]));
  const byColumn = (a: MockTask, b: MockTask) =>
    (column.get(a.waveId) ?? 0) - (column.get(b.waveId) ?? 0);
  for (const task of [...tasks].sort((a, b) => byStore(a, b) || byColumn(a, b))) {
    stores.set(task.store.id, [...(stores.get(task.store.id) ?? []), task]);
  }
  return [...stores.values()].flatMap((own): DashboardMatrixRow[] => {
    const [first] = own;
    if (!first) return [];
    return [
      {
        store: first.store,
        region_id: first.regionId,
        cells: own.map((task) => ({
          wave_id: task.waveId,
          basket_id: waveOf(waves, task).basket.id,
          task_id: task.id,
          status: task.status,
          operator:
            task.status === "not_started" || task.status === "not_collected" ? null : task.operator,
          rows_total: task.rows.length,
          rows_marked: task.rows.filter((row) => row.status !== "not_marked").length,
        })),
      },
    ];
  });
}

/** Причины, по которым маркет требует внимания (Q-53): собранные и ждущие проверки сюда не попадают. */
export function attentionKinds(task: MockTask, wave: MockWave): AttentionMarketKind[] {
  const pastDeadline = Date.parse(wave.endsAt) < MONITORING_NOW_MS;
  switch (task.status) {
    case "not_collected":
      return ["not_collected"];
    case "rework":
      return pastDeadline ? ["overdue", "rework"] : ["rework"];
    case "in_progress":
      if (task.lock === null) return pastDeadline ? ["overdue", "stuck"] : ["stuck"];
      return pastDeadline ? ["overdue"] : [];
    case "not_started":
      return pastDeadline ? ["overdue"] : [];
    default:
      return [];
  }
}

function attentionRows(task: MockTask): DashboardAttentionRow[] {
  return task.rows.flatMap((row): DashboardAttentionRow[] => {
    if (row.status !== "attention") return [];
    const price = row.shelfPrice;
    const previous = row.previousPrice;
    return [
      {
        id: row.id,
        version: task.version,
        task_id: task.id,
        wave_id: task.waveId,
        region_id: task.regionId,
        status: row.status,
        warnings: row.warnings,
        sku: { id: row.skuId, code: row.skuCode, name: row.skuName },
        store: task.store,
        operator: row.enteredBy,
        shelf_price: price,
        previous_price: previous,
        deviation_percent:
          price !== null && previous !== null
            ? Math.round(((price - previous) / previous) * 1000) / 10
            : null,
        entered_at: row.enteredAt,
      },
    ];
  });
}

/** «Требуют внимания»: строки «Внимание» (новые первыми) и маркеты по причинам. */
export function buildAttention(
  tasks: readonly MockTask[],
  waves: readonly MockWave[],
  limit: number,
): Omit<DashboardAttention, "wave"> {
  const rows = tasks
    .flatMap(attentionRows)
    .sort((a, b) => (b.entered_at ?? "").localeCompare(a.entered_at ?? ""));
  const markets = tasks
    .flatMap((task): DashboardAttentionMarket[] => {
      const wave = waveOf(waves, task);
      const kinds = attentionKinds(task, wave);
      return kinds.length === 0
        ? []
        : [
            {
              task_id: task.id,
              version: task.version,
              status: task.status,
              kinds,
              store: task.store,
              basket: basketRef(wave),
              region_id: task.regionId,
              operator: task.operator,
              wave_id: wave.id,
              wave_starts_at: new Date(wave.startsAt).toISOString(),
              wave_ends_at: new Date(wave.endsAt).toISOString(),
            },
          ];
    })
    .sort(
      (a, b) =>
        ATTENTION_MARKET_KINDS.indexOf(a.kinds[0] ?? "stuck") -
          ATTENTION_MARKET_KINDS.indexOf(b.kinds[0] ?? "stuck") ||
        a.store.name.localeCompare(b.store.name, "ru"),
    );
  const countKind = (kind: AttentionMarketKind) =>
    markets.filter((market) => market.kinds.includes(kind)).length;
  return {
    rows: { total: rows.length, items: rows.slice(0, limit) },
    markets: {
      total: markets.length,
      by_kind: {
        overdue: countKind("overdue"),
        not_collected: countKind("not_collected"),
        rework: countKind("rework"),
        stuck: countKind("stuck"),
      },
      items: markets.slice(0, limit),
    },
  };
}

/** «Сейчас в маркетах»: активные блокировки, раньше всех истекающие — первыми. */
export function buildLive(
  tasks: readonly MockTask[],
  waves: readonly MockWave[],
  nowMs: number,
): DashboardLive {
  const items = tasks
    .flatMap((task) => {
      const wave = waveOf(waves, task);
      const lock = task.lock;
      if (!lock) return [];
      const expiresMs = lock.lastActivityMs + MOCK_LOCK_TIMEOUT_MINUTES * MINUTE_MS;
      if (expiresMs <= nowMs) return [];
      return [
        {
          task_id: task.id,
          operator: lock.operator,
          store: task.store,
          basket: basketRef(wave),
          wave: { id: wave.id, iso_year: wave.isoYear, number: wave.number },
          region_id: task.regionId,
          locked_at: new Date(lock.lockedAtMs).toISOString(),
          last_activity_at: new Date(lock.lastActivityMs).toISOString(),
          expires_at: new Date(expiresMs).toISOString(),
        },
      ];
    })
    .sort((a, b) => a.expires_at.localeCompare(b.expires_at));
  return {
    server_time: new Date(nowMs).toISOString(),
    lock_timeout_minutes: MOCK_LOCK_TIMEOUT_MINUTES,
    lock_reminder_minutes: MOCK_LOCK_REMINDER_MINUTES,
    items,
  };
}
