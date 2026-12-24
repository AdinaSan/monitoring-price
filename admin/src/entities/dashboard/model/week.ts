/** Неделя сборов: ISO-год и номер (Q-07). */
export interface WeekOption {
  isoYear: number;
  number: number;
}

const WEEK_PATTERN = /^(\d{4})-(\d{1,2})$/;
const MAX_WEEK = 53;

/** Ключ недели для значения выбора и адреса: `2026-49`. */
export const weekValue = (week: WeekOption): string =>
  `${String(week.isoYear)}-${String(week.number)}`;

/** `2026-49` → неделя; `latest` или мусор → `null` (последняя неделя). */
export function parseWeek(value: string | null): WeekOption | null {
  const match = WEEK_PATTERN.exec(value ?? "");
  if (!match) return null;
  const number = Number(match[2]);
  return number >= 1 && number <= MAX_WEEK ? { isoYear: Number(match[1]), number } : null;
}
