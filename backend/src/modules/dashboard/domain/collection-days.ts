import {
  addDays,
  compareDates,
  formatLocalDate,
  type LocalDate,
  toEpochDay,
} from '../../waves/schedule/local-date';
import { localDateOf } from '../../waves/schedule/time-zone';
import type { CollectionDay } from '../dto/dashboard-summary.dto';

/** Больше дней на графике не показываем (месячная волна — 7 дней сбора, с запасом на поздние отметки). */
export const MAX_COLLECTION_DAYS = 62;

/** Последняя миллисекунда перед сроком: срок 00:00 — последний день сбора накануне. */
const END_EXCLUSIVE_MS = 1;

/** Строк отмечено за день по корзине (из SQL). */
export interface DayBasketCount {
  date: string;
  basketId: string;
  rows: number;
}

export interface CollectionInput {
  windows: readonly { startsAt: Date; endsAt: Date }[];
  counts: readonly DayBasketCount[];
  now: Date;
  timeZone: string;
}

export interface CollectionResult {
  checkedTotal: number;
  checkedToday: number;
  days: CollectionDay[];
}

/** `YYYY-MM-DD` → дата. */
export function parseLocalDate(value: string): LocalDate {
  const [year, month, day] = value.split('-').map(Number);
  return { year: year ?? 0, month: month ?? 0, day: day ?? 0 };
}

/**
 * «Сбор по дням волны»: дни от самого раннего старта до последнего дня срока сбора, плюс дни
 * поздних отметок (после срока, на доработке); пустые дни тоже в ряду, будущие помечены.
 */
export function collectionDays(input: CollectionInput): CollectionResult {
  const today = localDateOf(input.now, input.timeZone);
  const todayKey = formatLocalDate(today);
  const range = dayRange(input);
  const byDay = new Map<string, Map<string, number>>();
  for (const count of input.counts) {
    const baskets = byDay.get(count.date) ?? new Map<string, number>();
    baskets.set(
      count.basketId,
      (baskets.get(count.basketId) ?? 0) + count.rows,
    );
    byDay.set(count.date, baskets);
  }
  const days: CollectionDay[] = [];
  if (range !== null) {
    const length = Math.min(
      toEpochDay(range.to) - toEpochDay(range.from) + 1,
      MAX_COLLECTION_DAYS,
    );
    for (let offset = 0; offset < length; offset += 1) {
      const date = addDays(range.from, offset);
      const key = formatLocalDate(date);
      const baskets = [...(byDay.get(key) ?? new Map<string, number>())];
      days.push({
        date: key,
        is_today: key === todayKey,
        is_future: compareDates(date, today) > 0,
        total: baskets.reduce((sum, [, rows]) => sum + rows, 0),
        by_basket: baskets.map(([basketId, rows]) => ({
          basket_id: basketId,
          rows,
        })),
      });
    }
  }
  const total = input.counts.reduce((sum, count) => sum + count.rows, 0);
  const todayRows = [...(byDay.get(todayKey)?.values() ?? [])].reduce(
    (sum, rows) => sum + rows,
    0,
  );
  return { checkedTotal: total, checkedToday: todayRows, days };
}

function dayRange(
  input: CollectionInput,
): { from: LocalDate; to: LocalDate } | null {
  const dates = [
    ...input.windows.flatMap((window) => [
      localDateOf(window.startsAt, input.timeZone),
      localDateOf(
        new Date(window.endsAt.getTime() - END_EXCLUSIVE_MS),
        input.timeZone,
      ),
    ]),
    ...input.counts.map((count) => parseLocalDate(count.date)),
  ];
  const [first, ...rest] = dates;
  if (first === undefined) return null;
  let from = first;
  let to = first;
  for (const date of rest) {
    if (compareDates(date, from) < 0) from = date;
    if (compareDates(date, to) > 0) to = date;
  }
  return { from, to };
}
