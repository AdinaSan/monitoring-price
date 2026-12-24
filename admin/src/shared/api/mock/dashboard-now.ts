import type { DashboardNow, DashboardNowQuery, DashboardNowTarget } from "../types";
import { MOCK_TODAY } from "./baskets-state";
import { basketRef } from "./dashboard-lists";
import { countTasks, dayInTashkent } from "./dashboard-summary";
import { byStore, MONITORING_NOW_MS } from "./monitoring-scope";
import type { MockMarketStatus, MockTask, MockWave, MonitoringWorld } from "./monitoring-types";

const DAY_MS = 86_400_000;
const LAST_MOMENT_MS = 1;
const UNFINISHED: readonly MockMarketStatus[] = ["not_started", "rework", "in_progress"];
const OPEN: readonly MockMarketStatus[] = [...UNFINISHED, "collected"];

interface CurrentScope {
  waves: MockWave[];
  tasks: MockTask[];
}

const byDeadline = (a: MockWave, b: MockWave) =>
  Date.parse(a.endsAt) - Date.parse(b.endsAt) || a.basket.code.localeCompare(b.basket.code);

/** Идущие сборы и закрытые с незавершёнными маркетами (правила `GET /admin/dashboard/now`); задания — по срокам. */
export function currentScope(world: MonitoringWorld, visible: readonly MockTask[]): CurrentScope {
  const waves = world.waves
    .filter((wave) =>
      visible.some(
        (task) =>
          task.waveId === wave.id && (wave.status === "active" || OPEN.includes(task.status)),
      ),
    )
    .sort(byDeadline);
  const tasks = waves.flatMap((wave) =>
    visible.filter((task) => task.waveId === wave.id).sort(byStore),
  );
  return { waves, tasks };
}

/** Дней до последнего дня сбора; `null` — срок прошёл или сбор закрыт. */
function daysLeft(wave: MockWave): number | null {
  const endsMs = Date.parse(wave.endsAt);
  if (wave.status === "closed" || endsMs <= MONITORING_NOW_MS) return null;
  const lastDay = dayInTashkent(new Date(endsMs - LAST_MOMENT_MS).toISOString());
  return Math.round((Date.parse(lastDay) - Date.parse(MOCK_TODAY)) / DAY_MS);
}

const target = (task: MockTask | undefined): DashboardNowTarget | null =>
  task ? { wave_id: task.waveId, task_id: task.id } : null;

const warnings = (task: MockTask) => task.rows.filter((row) => row.status === "attention").length;

/** Счётчики плиток и сборы — те же правила, что `now-counters.ts` бэкенда. */
export function buildNow({ waves, tasks }: CurrentScope, query: DashboardNowQuery): DashboardNow {
  const deadlines = new Map(waves.map((wave) => [wave.id, daysLeft(wave)]));
  const awaitsReview = (task: MockTask) => task.status === "collected" && task.sentAt === null;
  const toReview = tasks.filter(awaitsReview);
  const toApprove = tasks.filter((task) => task.status !== "approved" && task.sentAt !== null);
  const warned = tasks.filter((task) => warnings(task) > 0);
  const unfinished = UNFINISHED.flatMap((status) => tasks.filter((task) => task.status === status));
  const withDeadline = (value: number | null) =>
    unfinished.filter((task) => deadlines.get(task.waveId) === value).length;
  const counts = countTasks(unfinished);
  return {
    server_time: new Date(MONITORING_NOW_MS).toISOString(),
    region_id: query.region_id ?? null,
    to_review: { tasks: toReview.length, first: target(toReview[0]) },
    to_approve: { tasks: toApprove.length, first: target(toApprove[0]) },
    attention: {
      rows: warned.reduce((sum, task) => sum + warnings(task), 0),
      tasks: warned.length,
      first: target(warned.find(awaitsReview) ?? warned[0]),
    },
    collecting: {
      tasks: unfinished.length,
      not_started: counts.not_started,
      in_progress: counts.in_progress,
      rework: counts.rework,
      due_today: withDeadline(0),
      overdue: withDeadline(null),
      first: target(unfinished[0]),
    },
    collections: waves.map((wave) => ({
      wave_id: wave.id,
      basket: basketRef(wave),
      starts_at: new Date(wave.startsAt).toISOString(),
      ends_at: new Date(wave.endsAt).toISOString(),
      status: wave.status,
      days_left: deadlines.get(wave.id) ?? null,
      tasks: countTasks(tasks.filter((task) => task.waveId === wave.id)),
    })),
  };
}
