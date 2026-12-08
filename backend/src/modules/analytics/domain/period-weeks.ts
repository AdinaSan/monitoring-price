import { MS_PER_DAY } from '../../../common/time/clock';

export const DAYS_PER_WEEK = 7;
export const MS_PER_WEEK = DAYS_PER_WEEK * MS_PER_DAY;

/** Период «последние N недель» в фильтрах виджетов и истории промо. */
export const PERIOD_WEEKS = { min: 1, max: 104, default: 12 } as const;

/** Неделя оси: ISO-неделя старта волн (Q-07) и самый ранний старт волн этой недели. */
export interface WeekRef {
  isoYear: number;
  number: number;
  startsAt: Date;
}

/** Ключ недели для Map: `2026-51`. */
export function weekKey(week: { isoYear: number; number: number }): string {
  return `${week.isoYear}-${week.number}`;
}

/**
 * Начало окна «последние `weeks` недель» до старта `latest` (не включая): волны со стартом
 * в `(latest − weeks × 7 дней, latest]`. Еженедельная корзина даёт ровно `weeks` волн.
 */
export function periodStart(latest: Date, weeks: number): Date {
  return new Date(latest.getTime() - weeks * MS_PER_WEEK);
}

/** Уникальные недели волн по возрастанию, у каждой — самый ранний старт. */
export function weeksOf(
  waves: readonly { isoYear: number; number: number; startsAt: Date }[],
): WeekRef[] {
  const byKey = new Map<string, WeekRef>();
  for (const wave of waves) {
    const key = weekKey(wave);
    const known = byKey.get(key);
    if (known === undefined || wave.startsAt < known.startsAt) {
      byKey.set(key, {
        isoYear: wave.isoYear,
        number: wave.number,
        startsAt: wave.startsAt,
      });
    }
  }
  return [...byKey.values()].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );
}

/** Сколько недель между стартами (округление до целой недели). */
export function weeksBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / MS_PER_WEEK);
}
