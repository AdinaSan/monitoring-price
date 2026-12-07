import type { AppTask } from "../../contracts/collection";

export const MOCK_LOCK_MINUTES = 180;
export const MOCK_REMINDER_MINUTES = 15;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

export const ACTIVE_TASK_ID = "task-active";
export const BUSY_TASK_ID = "task-busy-shahzod";
export const BUSY_OWNER = "Шахзод Р.";
export const OTHER_BUSY_OWNER = "Азиз К.";

/** Задания, которые мок отвергает при взятии (макеты: недоступно, волна закрыта). */
export const BLOCKED_TASKS = {
  "task-unavailable": "not_available",
  "task-closed": "wave_closed",
} as const;

export type TaskBlock = (typeof BLOCKED_TASKS)[keyof typeof BLOCKED_TASKS];

export function blockOf(taskId: string): TaskBlock | null {
  const found = Object.entries(BLOCKED_TASKS).find(([id]) => id === taskId);
  return found ? found[1] : null;
}

interface TaskSeed {
  id: string;
  store: string;
  chain: string;
  basket: string;
  kind?: "chain" | "bazaar";
  status: AppTask["status"];
  total: number;
  assignment: AppTask["assignment"];
  group: "assigned" | "free";
  /** Кто держит маркет: `HELD_BY_ME` — сам оператор, иначе чужое имя. */
  heldBy?: string;
  /** Сколько минут назад была последняя активность владельца блокировки. */
  idleMinutes?: number;
}

/** Маркет держит сам оператор мока. */
const HELD_BY_ME = "me";

const SEEDS: readonly TaskSeed[] = [
  {
    id: ACTIVE_TASK_ID,
    store: "Сеть Б · Юнусабад",
    chain: "Сеть Б",
    basket: "KVI",
    status: "in_progress",
    total: 120,
    assignment: "permanent",
    group: "assigned",
    heldBy: HELD_BY_ME,
    idleMinutes: 60,
  },
  {
    id: "task-rework",
    store: "Сеть В · Сергели",
    chain: "Сеть В",
    basket: "SKVI",
    status: "rework",
    total: 100,
    assignment: "permanent",
    group: "assigned",
  },
  {
    id: "task-new",
    store: "Сеть А · Чиланзар",
    chain: "Сеть А",
    basket: "First Price",
    status: "not_started",
    total: 100,
    assignment: "one_time",
    group: "assigned",
  },
  {
    id: "task-done",
    store: "Сеть Д · Шайхантахур",
    chain: "Сеть Д",
    basket: "KVI",
    status: "collected",
    total: 100,
    assignment: "permanent",
    group: "assigned",
  },
  {
    id: "task-free-fp",
    store: "Сеть Г · Мирзо-Улугбек",
    chain: "Сеть Г",
    basket: "First Price",
    status: "not_started",
    total: 100,
    assignment: "free",
    group: "free",
  },
  {
    id: "task-free-skvi",
    store: "Сеть Г · Мирзо-Улугбек",
    chain: "Сеть Г",
    basket: "SKVI",
    status: "not_started",
    total: 100,
    assignment: "free",
    group: "free",
  },
  {
    id: "task-busy-aziz",
    store: "Сеть Г · Мирзо-Улугбек",
    chain: "Сеть Г",
    basket: "KVI",
    status: "in_progress",
    total: 100,
    assignment: "free",
    group: "free",
    heldBy: OTHER_BUSY_OWNER,
    idleMinutes: 20,
  },
  {
    id: BUSY_TASK_ID,
    store: "Базар Чорсу",
    chain: "Базар",
    basket: "First Price",
    kind: "bazaar",
    status: "in_progress",
    total: 100,
    assignment: "free",
    group: "free",
    heldBy: BUSY_OWNER,
    idleMinutes: 140,
  },
  {
    id: "task-free-kvi",
    store: "Базар Чорсу",
    chain: "Базар",
    basket: "KVI",
    kind: "bazaar",
    status: "not_started",
    total: 100,
    assignment: "free",
    group: "free",
  },
  {
    id: "task-unavailable",
    store: "Сеть Е · Яккасарай",
    chain: "Сеть Е",
    basket: "KVI",
    status: "not_started",
    total: 100,
    assignment: "free",
    group: "free",
  },
  {
    id: "task-closed",
    store: "Сеть Ж · Учтепа",
    chain: "Сеть Ж",
    basket: "KVI",
    status: "not_started",
    total: 100,
    assignment: "free",
    group: "free",
  },
];

export interface MockTaskRecord {
  seed: TaskSeed;
  task: AppTask;
}

function lockFor(seed: TaskSeed, now: number): AppTask["lock"] {
  if (!seed.heldBy) return null;
  const activityAt = now - (seed.idleMinutes ?? 0) * MS_PER_MINUTE;
  return {
    is_mine: seed.heldBy === HELD_BY_ME,
    locked_by_name: seed.heldBy === HELD_BY_ME ? null : seed.heldBy,
    locked_at: new Date(activityAt).toISOString(),
    expires_at: new Date(activityAt + MOCK_LOCK_MINUTES * MS_PER_MINUTE).toISOString(),
    last_activity_at: new Date(activityAt).toISOString(),
  };
}

export function buildTaskRecords(): MockTaskRecord[] {
  const now = Date.now();
  return SEEDS.map((seed) => {
    const task: AppTask = {
      id: seed.id,
      wave: {
        id: "wave-51",
        number: "2026-W51",
        starts_at: new Date(now - MS_PER_DAY).toISOString(),
        ends_at: new Date(now + 5 * MS_PER_DAY).toISOString(),
      },
      basket: { id: `basket-${seed.basket}`, code: seed.basket, name: seed.basket },
      store: {
        id: `store-${seed.store}`,
        name: seed.store,
        chain_name: seed.chain,
        kind: seed.kind ?? "chain",
        address: null,
      },
      status: seed.status,
      progress: { done: 0, total: seed.total, attention: 0, rework: 0 },
      lock: lockFor(seed, now),
      assignment: seed.assignment,
      action: "start",
    };
    return { seed, task };
  });
}

export function isFree(record: MockTaskRecord): boolean {
  return record.seed.group === "free";
}
