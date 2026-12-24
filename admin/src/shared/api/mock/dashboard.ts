import type { AdminApi } from "../admin-api";
import type { DashboardSummary } from "../types";
import type { MockContext } from "./context";
import { notFoundError } from "./errors";
import { buildAttention, buildLive, buildMatrix, DEFAULT_ATTENTION_LIMIT } from "./dashboard-lists";
import { buildNow, currentScope } from "./dashboard-now";
import { buildSummary, countRows, countTasks } from "./dashboard-summary";
import {
  inScope,
  regionNotAllowed,
  requireAccess,
  selectWeek,
  toWaveWeek,
  visibleTasks,
  wavesOfWeek,
  type WeekQuery,
} from "./monitoring-scope";
import type { MonitoringWorld } from "./monitoring-types";

type DashboardHandlers = Pick<
  AdminApi,
  | "getDashboard"
  | "getDashboardNow"
  | "getDashboardMatrix"
  | "getDashboardAttention"
  | "getDashboardLive"
  | "unlockTask"
>;

/**
 * Дашборд (`/admin/dashboard…`, право `dashboard.view`) и «Снять блокировку» (`operators.manage`).
 * Неделя — последняя с заданиями в регионах сотрудника или заданная; нет волн — `wave: null`.
 * Чужой регион — 403 `region_not_allowed`. Снятие блокировки идемпотентно: «В работе» без отмеченных
 * строк возвращается в «Не начат».
 */
export function createDashboardHandlers(
  ctx: MockContext,
  world: MonitoringWorld,
): DashboardHandlers {
  const week = (query: WeekQuery) => {
    const user = requireAccess(ctx, "dashboard.view");
    const visible = visibleTasks(world, user, query.region_id);
    const key = selectWeek(world, visible, query);
    if (!key) return null;
    const waves = wavesOfWeek(world, visible, key);
    const ids = new Set(waves.map((wave) => wave.id));
    return {
      waves,
      key,
      tasks: visible.filter((task) => ids.has(task.waveId)),
      wave: toWaveWeek(key, waves),
    };
  };
  return {
    getDashboard: async (query) => {
      await ctx.pause();
      const found = week(query);
      if (!found) {
        const empty: DashboardSummary = {
          wave: null,
          region_id: query.region_id ?? null,
          tasks: countTasks([]),
          stores: 0,
          rows: countRows([]),
          progress_percent: null,
          price_coverage: null,
          regions: [],
          collection: { checked_total: 0, checked_today: 0, days: [] },
        };
        return empty;
      }
      return {
        wave: found.wave,
        ...buildSummary(found.tasks, found.waves, query.region_id ?? null),
      };
    },
    getDashboardNow: async (query) => {
      await ctx.pause();
      const user = requireAccess(ctx, "dashboard.view");
      return buildNow(currentScope(world, visibleTasks(world, user, query.region_id)), query);
    },
    getDashboardMatrix: async (query) => {
      await ctx.pause();
      const found = week(query);
      return found
        ? { wave: found.wave, items: buildMatrix(found.tasks, found.waves) }
        : { wave: null, items: [] };
    },
    getDashboardAttention: async (query) => {
      await ctx.pause();
      const limit = query.limit ?? DEFAULT_ATTENTION_LIMIT;
      if (query.current === "true") {
        const user = requireAccess(ctx, "dashboard.view");
        const { tasks, waves } = currentScope(world, visibleTasks(world, user, query.region_id));
        return { wave: null, ...buildAttention(tasks, waves, limit) };
      }
      const found = week(query);
      if (!found) {
        return {
          wave: null,
          rows: { total: 0, items: [] },
          markets: {
            total: 0,
            by_kind: { overdue: 0, not_collected: 0, rework: 0, stuck: 0 },
            items: [],
          },
        };
      }
      return {
        wave: found.wave,
        ...buildAttention(found.tasks, found.waves, limit),
      };
    },
    getDashboardLive: async (query) => {
      await ctx.pause();
      const user = requireAccess(ctx, "dashboard.view");
      const tasks = visibleTasks(world, user, query.region_id);
      return buildLive(tasks, world.waves, ctx.now());
    },
    unlockTask: async (taskId) => {
      await ctx.pause();
      const user = requireAccess(ctx, "operators.manage");
      const task = world.tasks.find((item) => item.id === taskId);
      if (!task) throw notFoundError();
      if (!inScope(user, task.regionId)) throw regionNotAllowed();
      if (task.lock === null) return;
      task.lock = null;
      const marked = task.rows.some((row) => row.status !== "not_marked");
      if (!marked) task.status = "not_started";
    },
  };
}
