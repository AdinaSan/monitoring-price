import { MINUTES_IN_HOUR } from "../config/constants";

export interface ShortDuration {
  unit: "hours" | "minutes";
  count: number;
}

/** Остаток времени для компактной подписи: от часа — целые часы («2ч»), меньше — минуты («55м»). */
export function toShortDuration(minutes: number): ShortDuration {
  const safe = Math.max(Math.round(minutes), 0);
  if (safe >= MINUTES_IN_HOUR) {
    return { unit: "hours", count: Math.round(safe / MINUTES_IN_HOUR) };
  }
  return { unit: "minutes", count: safe };
}

export interface HoursMinutes {
  hours: number;
  minutes: number;
}

/** Длительность для сводки: «1ч 52м» — часы и остаток минут. */
export function toHoursMinutes(minutes: number): HoursMinutes {
  const safe = Math.max(Math.round(minutes), 0);
  return { hours: Math.floor(safe / MINUTES_IN_HOUR), minutes: safe % MINUTES_IN_HOUR };
}
