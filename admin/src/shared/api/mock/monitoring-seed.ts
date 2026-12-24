import type { BasketsState } from "./baskets-state";
import { MOCK_TODAY } from "./baskets-state";
import { MOCK_NOW_ISO, seedId } from "./common";
import { buildPhotos, buildRows } from "./monitoring-rows";
import type {
  MockLock,
  MockMarketStatus,
  MockPersonRef,
  MockStoreRef,
  MockTask,
  MockWave,
  MonitoringWorld,
} from "./monitoring-types";
import type { MockOperatorRecord } from "./operators-seed";
import { MOCK_REGIONS } from "./seed";

const K_STORE = 64;
const K_TASK = 71;
/** Id задания в моке «Проверки» (`review-seed`): ссылка с дашборда открывает тот же маркет. */
const K_REVIEW_TASK = 61;
/** Место маркета в списке «Проверки» по индексу `STORES`; `null` — в моке «Проверки» его нет (Чорсу). */
const REVIEW_PLACE: readonly (number | null)[] = [0, 1, 2, 3, null, 4, 5];
/** Виртуальная волна SKVI: есть только на дашборде, в «Проверке» мока её нет. */
const EXTRA_WAVE_ID = seedId(34, 249);
const MINUTE_MS = 60_000;
const ISO_YEAR = 2026;
const CURRENT_NUMBER = 49;
const SKVI_WAVE_ENDS = "2026-12-08T00:00:00+05:00";

/** Маркеты мока: название, сеть, тип, индекс региона (0 — Ташкент, 1 — Самарканд). Id — как в `review-seed`. */
const STORES: readonly [string, string, "chain" | "bazaar", number][] = [
  ["Юнусабад", "Сеть Б", "chain", 0],
  ["Чиланзар", "Makro", "chain", 0],
  ["Сергели", "Havas", "chain", 0],
  ["Мирзо-Улугбек", "Korzinka Go", "chain", 0],
  ["Чорсу", "Базар", "bazaar", 0],
  ["Самарканд центр", "Makro", "chain", 1],
  ["Сиаб", "Сеть Б", "chain", 1],
];

interface TaskPlan {
  store: number;
  status: MockMarketStatus;
  marked?: number;
  /** Проверен менеджером и передан на утверждение. */
  sent?: boolean;
  /** Блокировка: сколько минут назад взят маркет и сколько назад была последняя активность. */
  lock?: readonly [number, number];
}

/** KVI, неделя 49: все статусы, две блокировки (одна на исходе) и «завис» в Сиабе. */
const KVI_CURRENT: readonly TaskPlan[] = [
  { store: 0, status: "collected" },
  { store: 1, status: "rework" },
  { store: 2, status: "in_progress", marked: 5, lock: [120, 40] },
  { store: 3, status: "not_collected" },
  { store: 4, status: "in_progress", marked: 3, lock: [175, 170] },
  { store: 5, status: "approved" },
  { store: 6, status: "in_progress", marked: 6 },
];
const SKVI_CURRENT: readonly TaskPlan[] = [
  { store: 0, status: "approved" },
  { store: 1, status: "collected" },
  { store: 2, status: "not_started" },
  { store: 5, status: "not_started" },
];
const KVI_PREVIOUS: readonly TaskPlan[] = [
  { store: 0, status: "approved" },
  { store: 1, status: "approved" },
  { store: 2, status: "collected", sent: true },
  { store: 3, status: "not_collected" },
  { store: 4, status: "approved" },
  { store: 5, status: "approved" },
  { store: 6, status: "collected" },
];

function storeRef(index: number): MockStoreRef {
  const [name, chain, kind] = STORES[index] ?? STORES[0] ?? ["", "", "chain", 0];
  return { id: seedId(K_STORE, index), name, chain_name: chain, kind };
}

function regionIdOf(storeIndex: number): string {
  const regionIndex = STORES[storeIndex]?.[3] ?? 0;
  return MOCK_REGIONS[regionIndex]?.id ?? "";
}

/** Волны мира: волны корзин из мока корзин + виртуальная SKVI недели 49 (чтобы в матрице было несколько корзин). */
function worldWaves(baskets: BasketsState): MockWave[] {
  const real = baskets.baskets.flatMap((basket) =>
    basket.waves.map((wave): MockWave => ({
      id: wave.id,
      basket: wave.basket,
      isoYear: wave.iso_year,
      number: wave.number,
      startsAt: wave.starts_at,
      endsAt: wave.ends_at,
      status: wave.status,
    })),
  );
  const skvi = baskets.baskets.find((basket) => basket.code === "SKVI");
  if (!skvi) return real;
  const current = real.find((wave) => wave.number === CURRENT_NUMBER);
  const extra: MockWave = {
    id: EXTRA_WAVE_ID,
    basket: { id: skvi.id, code: skvi.code, name: skvi.name },
    isoYear: ISO_YEAR,
    number: CURRENT_NUMBER,
    startsAt: current?.startsAt ?? "2026-11-30T00:00:00+05:00",
    endsAt: SKVI_WAVE_ENDS,
    status: "active",
  };
  return [...real, extra];
}

function operatorPool(operators: readonly MockOperatorRecord[], regionId: string) {
  return operators
    .filter(
      (item) =>
        item.operator.status === "active" &&
        item.operator.regions.some((region) => region.id === regionId),
    )
    .map((item): MockPersonRef => ({ id: item.operator.id, full_name: item.operator.full_name }));
}

function plansOf(wave: MockWave): readonly TaskPlan[] {
  if (wave.basket.code === "SKVI") return SKVI_CURRENT;
  return wave.number === CURRENT_NUMBER ? KVI_CURRENT : KVI_PREVIOUS;
}

function dayOf(iso: string): string {
  return iso.slice(0, 10);
}

/** Дней сбора до «сегодня» мока (включительно); у закрытой волны — до её срока. */
function daysSpanOf(wave: MockWave): number {
  const first = Date.parse(`${dayOf(wave.startsAt)}T00:00:00Z`);
  const today = Date.parse(`${MOCK_TODAY}T00:00:00Z`);
  const last = wave.status === "active" ? today : Math.min(today, Date.parse(wave.endsAt));
  return Math.max(Math.floor((last - first) / (24 * 60 * MINUTE_MS)), 0) + 1;
}

function taskId(wave: MockWave, waveIndex: number, storeIndex: number): string {
  const place = wave.id === EXTRA_WAVE_ID ? null : (REVIEW_PLACE[storeIndex] ?? null);
  return place === null
    ? seedId(K_TASK, waveIndex * 10 + storeIndex)
    : seedId(K_REVIEW_TASK, waveIndex * 10 + place);
}

function buildTask(
  wave: MockWave,
  waveIndex: number,
  plan: TaskPlan,
  operators: readonly MockOperatorRecord[],
  nowMs: number,
): MockTask {
  const regionId = regionIdOf(plan.store);
  const pool = operatorPool(operators, regionId);
  const operator = pool[(plan.store + waveIndex) % Math.max(pool.length, 1)] ?? null;
  const taskKey = waveIndex * 10 + plan.store;
  const taken = plan.status !== "not_started" && plan.status !== "not_collected";
  const rows = buildRows({
    taskKey,
    storeIndex: plan.store,
    status: plan.sent ? "approved" : plan.status,
    marked: plan.marked ?? 0,
    firstDay: dayOf(wave.startsAt),
    daysSpan: daysSpanOf(wave),
    today: plan.status === "in_progress" && wave.status === "active",
    operator: taken ? operator : null,
  });
  const lock: MockLock | null =
    plan.lock && operator
      ? {
          operator,
          lockedAtMs: nowMs - plan.lock[0] * MINUTE_MS,
          lastActivityMs: nowMs - plan.lock[1] * MINUTE_MS,
        }
      : null;
  return {
    id: taskId(wave, waveIndex, plan.store),
    waveId: wave.id,
    store: storeRef(plan.store),
    regionId,
    status: plan.status,
    sentAt: plan.sent ? MOCK_NOW_ISO : null,
    operator,
    assignmentKind: plan.store % 3 === 0 ? "one_time" : "permanent",
    rows,
    photos: buildPhotos(taskKey, rows),
    lock,
    version: 3,
  };
}

/**
 * Мир мониторинга для дашборда, фото и профиля оператора: волны корзин, задания по маркетам с разными статусами,
 * строки с ценами и предупреждениями, фото и блокировки (время считается от `nowMs`).
 */
export function seedMonitoring(
  baskets: BasketsState,
  operators: readonly MockOperatorRecord[],
  nowMs: number,
): MonitoringWorld {
  const waves = worldWaves(baskets);
  const tasks = waves.flatMap((wave, waveIndex) =>
    plansOf(wave).map((plan) => buildTask(wave, waveIndex, plan, operators, nowMs)),
  );
  return { waves, tasks };
}
