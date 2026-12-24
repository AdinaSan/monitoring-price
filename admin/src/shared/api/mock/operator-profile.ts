import type { AdminApi } from "../admin-api";
import type { OperatorMarket } from "../types";
import type { MockContext } from "./context";
import { MOCK_LOCK_TIMEOUT_MINUTES } from "./dashboard-lists";
import { MOCK_TODAY } from "./baskets-state";
import { findOperator, requireOperatorsPermission } from "./operators-helpers";
import { currentMarketOf } from "./operator-activity";
import { buildCalendar, buildStats } from "./operator-stats";
import { byStore, selectWeek, visibleTasks, toWaveWeek, wavesOfWeek } from "./monitoring-scope";
import type { MockStoreRef, MonitoringWorld } from "./monitoring-types";
import { daysBetween, visitHistory } from "./monitoring-visits";
import { validationError } from "./staff-validation";

type ProfileHandlers = Pick<
  AdminApi,
  "getOperatorMarkets" | "getOperatorStats" | "getOperatorCalendar"
>;

const MINUTE_MS = 60_000;
const MAX_PERIOD_DAYS = 366;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Профиль оператора (`/admin/operators/{id}/markets|stats|calendar`, право `operators.view`):
 * маркеты недели волн, статистика за период (шаг — день, неделя или месяц) и календарь визитов месяца.
 * Чужой регион — 403 `region_not_allowed`, нет оператора — 404; `from` позже `to` или период длиннее года — 422.
 */
export function createOperatorProfileHandlers(
  ctx: MockContext,
  world: MonitoringWorld,
): ProfileHandlers {
  const history = (id: string) => {
    const record = findOperator(ctx, id);
    const stores = new Map<string, MockStoreRef>();
    for (const task of world.tasks) {
      if (record.operator.regions.some((region) => region.id === task.regionId))
        stores.set(task.store.id, task.store);
    }
    const seed = ctx.operators.indexOf(record) + 1;
    return record.operator.status === "active"
      ? visitHistory(seed, [...stores.values()], MOCK_TODAY)
      : [];
  };
  return {
    getOperatorMarkets: async (id, query) => {
      await ctx.pause();
      const user = requireOperatorsPermission(ctx, "view").user;
      findOperator(ctx, id);
      const visible = visibleTasks(world, user);
      const key = selectWeek(world, visible, query);
      if (!key) return { wave: null, current_market: null, items: [] };
      const waves = wavesOfWeek(world, visible, key);
      const ids = new Set(waves.map((wave) => wave.id));
      const own = visible
        .filter((task) => ids.has(task.waveId) && task.operator?.id === id)
        .sort(byStore);
      const items = own.flatMap((task): OperatorMarket[] => {
        const wave = waves.find((item) => item.id === task.waveId);
        if (!wave) return [];
        return [
          {
            task_id: task.id,
            wave_id: task.waveId,
            store: task.store,
            basket: wave.basket,
            region_id: task.regionId,
            status: task.status,
            assigned: true,
            assignment_kind: task.assignmentKind,
            rows_total: task.rows.length,
            rows_marked: task.rows.filter((row) => row.status !== "not_marked").length,
          },
        ];
      });
      return {
        wave: toWaveWeek(key, waves),
        current_market: currentMarketOf(world, own, id, MOCK_LOCK_TIMEOUT_MINUTES * MINUTE_MS),
        items,
      };
    },
    getOperatorStats: async (id, query) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "view");
      const { from, to } = query;
      const invalid =
        !DATE_PATTERN.test(from) ||
        !DATE_PATTERN.test(to) ||
        daysBetween(from, to) < 0 ||
        daysBetween(from, to) >= MAX_PERIOD_DAYS;
      if (invalid) {
        throw validationError([
          { path: "from", code: "invalid_period", message: "invalid_period" },
        ]);
      }
      return buildStats(history(id), from, to, query.group_by ?? "day");
    },
    getOperatorCalendar: async (id, month) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "view");
      if (!MONTH_PATTERN.test(month)) {
        throw validationError([{ path: "month", code: "invalid_month", message: "invalid_month" }]);
      }
      return buildCalendar(history(id), month);
    },
  };
}
