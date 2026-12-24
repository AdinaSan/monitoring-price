import type { DashboardNow, DashboardNowCollection } from "@/shared/api";

/** Сбор KVI 21–23 декабря, «сейчас» — 23 декабря; поля — что проверяет тест. */
export function nowCollection(
  overrides: Partial<Omit<DashboardNowCollection, "tasks">> & {
    tasks?: Partial<DashboardNowCollection["tasks"]>;
  } = {},
): DashboardNowCollection {
  const { tasks, ...rest } = overrides;
  return {
    wave_id: "wave-1",
    basket: { id: "basket-kvi", code: "KVI", name: "KVI" },
    starts_at: "2026-12-20T19:00:00.000Z",
    ends_at: "2026-12-23T19:00:00.000Z",
    status: "active",
    days_left: 0,
    ...rest,
    tasks: {
      total: 6,
      not_started: 0,
      in_progress: 0,
      collected: 0,
      rework: 0,
      approved: 0,
      not_collected: 0,
      ...tasks,
    },
  };
}

/** Ответ `GET /admin/dashboard/now`, где делать нечего: плитки в нулевом состоянии. */
export function dashboardNow(overrides: Partial<DashboardNow> = {}): DashboardNow {
  return {
    server_time: "2026-12-23T07:00:00.000Z",
    region_id: null,
    to_review: { tasks: 0, first: null },
    to_approve: { tasks: 0, first: null },
    attention: { rows: 0, tasks: 0, first: null },
    collecting: {
      tasks: 0,
      not_started: 0,
      in_progress: 0,
      rework: 0,
      due_today: 0,
      overdue: 0,
      first: null,
    },
    collections: [nowCollection({ tasks: { approved: 6 } })],
    ...overrides,
  };
}
