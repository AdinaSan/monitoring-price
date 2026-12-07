const WEEKDAY_KEYS = [
  "baskets.weekday_1",
  "baskets.weekday_2",
  "baskets.weekday_3",
  "baskets.weekday_4",
  "baskets.weekday_5",
  "baskets.weekday_6",
  "baskets.weekday_7",
] as const;

/** Ключ словаря для ISO-дня недели (1 — понедельник … 7 — воскресенье). */
export function weekdayKey(day: number): (typeof WEEKDAY_KEYS)[number] {
  return WEEKDAY_KEYS[day - 1] ?? WEEKDAY_KEYS[0];
}
