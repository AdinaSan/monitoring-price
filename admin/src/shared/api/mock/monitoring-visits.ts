import type { MockStoreRef } from "./monitoring-types";
import { addDays } from "./monitoring-rows";

/** История визитов мока начинается с этой даты (три месяца до «сегодня»). */
export const VISITS_FROM = "2026-08-01";
const DAY_MS = 86_400_000;
const SUNDAY = 0;
const HASH_A = 7_919;
const HASH_B = 104_729;
const HASH_MOD = 1_013;
const SKIP_EVERY = 4;
const DOUBLE_EVERY = 3;
const BASE_MINUTES = 40;
const MINUTES_SPREAD = 80;
const BASE_ROWS = 20;
const ROWS_SPREAD = 40;
const WARNING_MIN = 2;
const WARNING_SPREAD = 7;
const PERCENT = 100;

/** Один день работы оператора. */
export interface VisitDay {
  date: string;
  visits: number;
  minutes: number;
  rows: number;
  warnings: number;
  store: MockStoreRef;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Номер ISO-недели даты (= номер волны, «W49»). */
export function isoWeekNumber(date: string): number {
  const moment = new Date(`${date}T00:00:00Z`);
  const weekday = moment.getUTCDay() || 7;
  moment.setUTCDate(moment.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(moment.getUTCFullYear(), 0, 1);
  return Math.ceil(((moment.getTime() - yearStart) / DAY_MS + 1) / 7);
}

/** Понедельник недели даты. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  return addDays(date, 1 - weekday);
}

/**
 * Детерминированная история визитов оператора: по будням, иногда два визита в день, маркеты — из его региона.
 * Оператор без маркетов в регионе (нет заданий) историю не имеет.
 */
export function visitHistory(
  operatorSeed: number,
  stores: readonly MockStoreRef[],
  through: string,
): VisitDay[] {
  if (stores.length === 0) return [];
  const days: VisitDay[] = [];
  for (let offset = 0; offset <= daysBetween(VISITS_FROM, through); offset += 1) {
    const date = addDays(VISITS_FROM, offset);
    const seed = (operatorSeed * HASH_A + offset * HASH_B) % HASH_MOD;
    const store = stores[(seed + operatorSeed) % stores.length];
    if (new Date(`${date}T00:00:00Z`).getUTCDay() === SUNDAY || seed % SKIP_EVERY === 0 || !store) {
      continue;
    }
    const visits = seed % DOUBLE_EVERY === 0 ? 2 : 1;
    const rows = visits * (BASE_ROWS + (seed % ROWS_SPREAD));
    days.push({
      date,
      visits,
      minutes: visits * (BASE_MINUTES + (seed % MINUTES_SPREAD)),
      rows,
      warnings: Math.round((rows * (WARNING_MIN + (seed % WARNING_SPREAD))) / PERCENT),
      store,
    });
  }
  return days;
}
