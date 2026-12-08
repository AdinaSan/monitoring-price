/** ISO-неделя (Q-07: номер волны — ISO-неделя даты старта). Даты — `YYYY-MM-DD`, расчёт в UTC. */
export interface IsoWeek {
  isoYear: number;
  number: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_DAYS = 7;
const THURSDAY_OFFSET = 3;
const JANUARY = 0;
/** 4 января всегда попадает в первую ISO-неделю года. */
const FIRST_WEEK_DAY = 4;

/** День недели от понедельника: 0 — пн, 6 — вс. */
const weekday = (ms: number) => (new Date(ms).getUTCDay() + WEEK_DAYS - 1) % WEEK_DAYS;

function firstMonday(isoYear: number): number {
  const jan4 = Date.UTC(isoYear, JANUARY, FIRST_WEEK_DAY);
  return jan4 - weekday(jan4) * DAY_MS;
}

export function isoWeekOf(date: string): IsoWeek {
  const ms = Date.parse(`${date}T00:00:00Z`);
  const thursday = ms + (THURSDAY_OFFSET - weekday(ms)) * DAY_MS;
  const isoYear = new Date(thursday).getUTCFullYear();
  const number = Math.floor((thursday - firstMonday(isoYear)) / (WEEK_DAYS * DAY_MS)) + 1;
  return { isoYear, number };
}

/** Понедельник ISO-недели, `YYYY-MM-DD`. */
export function isoWeekStart(isoYear: number, number: number): string {
  const ms = firstMonday(isoYear) + (number - 1) * WEEK_DAYS * DAY_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Сортировка недель: новые первыми. */
export const byWeekDesc = (a: IsoWeek, b: IsoWeek) => b.isoYear - a.isoYear || b.number - a.number;
