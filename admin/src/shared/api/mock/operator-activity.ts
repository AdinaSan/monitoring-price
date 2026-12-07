import type { OfficeUser, Operator, OperatorActivity, OperatorCurrentMarket } from "../types";
import { percentOf } from "./dashboard-summary";
import { selectWeek, visibleTasks, wavesOfWeek } from "./monitoring-scope";
import type { MockTask, MonitoringWorld } from "./monitoring-types";

/** Блокировка оператора как «Статус: В маркете · …» (`OperatorCurrentMarket`); срок — по таймауту блокировки. */
export function currentMarketOf(
  world: MonitoringWorld,
  tasks: readonly MockTask[],
  operatorId: string,
  timeoutMs: number,
): OperatorCurrentMarket | null {
  const task = tasks.find((item) => item.lock?.operator.id === operatorId);
  const wave = world.waves.find((item) => item.id === task?.waveId);
  if (!task?.lock || !wave) return null;
  return {
    task_id: task.id,
    store: task.store,
    basket: wave.basket,
    locked_at: new Date(task.lock.lockedAtMs).toISOString(),
    expires_at: new Date(task.lock.lastActivityMs + timeoutMs).toISOString(),
  };
}

/**
 * Активность оператора для колонок списка (`OperatorListItem.activity`) по заданиям последней недели в регионах
 * сотрудника: маркеты, отмеченные строки, доля предупреждений и текущий маркет.
 */
export function operatorActivity(
  world: MonitoringWorld,
  user: OfficeUser,
  operator: Operator,
  lockTimeoutMs: number,
): OperatorActivity {
  const visible = visibleTasks(world, user);
  const week = selectWeek(world, visible, {});
  const waves = week ? wavesOfWeek(world, visible, week) : [];
  const ids = new Set(waves.map((wave) => wave.id));
  const own = visible.filter((task) => ids.has(task.waveId) && task.operator?.id === operator.id);
  const rows = own
    .flatMap((task) => task.rows)
    .filter((row) => row.enteredBy?.id === operator.id && row.status !== "not_marked");
  return {
    current_market:
      operator.status === "disabled"
        ? null
        : currentMarketOf(world, own, operator.id, lockTimeoutMs),
    wave: week ? { iso_year: week.isoYear, number: week.number } : null,
    markets: own.length,
    rows_checked: rows.length,
    warning_share_percent: percentOf(
      rows.filter((row) => row.warnings.length > 0).length,
      rows.length,
    ),
  };
}
