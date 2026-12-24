import { addDays, daysInMonth, monthOf, shiftMonth } from "@/shared/lib/iso-date";
import {
  REPEAT_PERIOD_DAYS,
  type Frequency,
  type NextWavePreview,
  type WaveBlocker,
} from "../types";
import { MOCK_TODAY, type MockBasket } from "./baskets-state";
import { activeVersion, basketCoverage } from "./baskets-views";
import type { LocationState } from "./locations-state";

const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;
const TASHKENT_OFFSET = "+05:00";
const THURSDAY = 4;
const DAY_DIGITS = 2;

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** ISO-день недели: 1 — понедельник … 7 — воскресенье. */
function isoWeekday(date: Date): number {
  return date.getUTCDay() === 0 ? WEEK_DAYS : date.getUTCDay();
}

/** ISO-номер недели даты (четверг определяет год). */
export function isoWeek(date: Date): { year: number; week: number } {
  const thursday = new Date(date.getTime() + (THURSDAY - isoWeekday(date)) * DAY_MS);
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const week = Math.floor((thursday.getTime() - yearStart) / DAY_MS / WEEK_DAYS) + 1;
  return { year: thursday.getUTCFullYear(), week };
}

function nextWeekday(from: Date, weekday: number): Date {
  const shift = (weekday - isoWeekday(from) + WEEK_DAYS) % WEEK_DAYS || WEEK_DAYS;
  return new Date(from.getTime() + shift * DAY_MS);
}

function firstWeekdayOfMonth(year: number, month: number, weekday: number): Date {
  const first = new Date(Date.UTC(year, month, 1));
  return new Date(
    first.getTime() + ((weekday - isoWeekday(first) + WEEK_DAYS) % WEEK_DAYS) * DAY_MS,
  );
}

/** Ближайший старт не раньше сегодня от даты начала; `null` — разовая волна уже прошла. */
function nextDated(startDate: string, frequency: Frequency): string | null {
  if (startDate >= MOCK_TODAY) return startDate;
  if (frequency === "once") return null;
  let next = startDate;
  for (let index = 1; next < MOCK_TODAY; index += 1) {
    next =
      frequency === "month"
        ? shiftMonths(startDate, index)
        : addDays(startDate, index * REPEAT_PERIOD_DAYS[frequency]);
  }
  return next;
}

/** То же число через `months` месяцев; в коротком месяце — последний день. */
function shiftMonths(date: string, months: number): string {
  const day = Number(date.slice(-DAY_DIGITS));
  const month = shiftMonth(monthOf(date), months);
  return addDays(`${month}-01`, Math.min(day, daysInMonth(month)) - 1);
}

function blockersOf(row: MockBasket, locations: LocationState): WaveBlocker[] {
  const blockers: WaveBlocker[] = [];
  if (row.archivedAt) blockers.push("basket_archived");
  if (!row.schedule) blockers.push("schedule_missing");
  else if (!row.schedule.is_active) blockers.push("schedule_inactive");
  if (!activeVersion(row)) blockers.push("no_active_version");
  if (basketCoverage(row, locations).collectable_stores_count === 0) {
    blockers.push("nothing_to_collect");
  }
  return blockers;
}

/** Предпросмотр следующей волны по правилам Q-39: старт 00:00 Ташкента, две недели — от последней волны, месяц — первый день старта. */
export function previewNextWave(row: MockBasket, locations: LocationState): NextWavePreview {
  const blockers = blockersOf(row, locations);
  const schedule = row.schedule;
  const empty: NextWavePreview = {
    basket_id: row.id,
    frequency: schedule?.frequency ?? null,
    blockers,
    due_now: false,
    iso_year: null,
    number: null,
    start_date: null,
    starts_at: null,
    ends_at: null,
    collection_days: null,
  };
  if (!schedule) return empty;
  const today = new Date(`${MOCK_TODAY}T00:00:00Z`);
  let start = nextWeekday(today, schedule.start_weekday);
  if (schedule.start_date !== null) {
    const dated = nextDated(schedule.start_date, schedule.frequency);
    if (dated === null) return { ...empty, blockers: [...blockers, "schedule_finished"] };
    start = new Date(`${dated}T00:00:00Z`);
  } else if (schedule.frequency === "month") {
    const sameMonth = firstWeekdayOfMonth(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      schedule.start_weekday,
    );
    start =
      sameMonth.getTime() > today.getTime()
        ? sameMonth
        : firstWeekdayOfMonth(
            today.getUTCFullYear(),
            today.getUTCMonth() + 1,
            schedule.start_weekday,
          );
  } else if (schedule.frequency === "two_weeks") {
    // В моке последняя волна корзины стартовала на прошлой неделе: следующий цикл — через неделю после ближайшего дня старта.
    start = new Date(start.getTime() + WEEK_DAYS * DAY_MS);
  }
  const { year, week } = isoWeek(start);
  const date = isoDate(start);
  return {
    ...empty,
    iso_year: year,
    number: week,
    start_date: date,
    starts_at: `${date}T00:00:00${TASHKENT_OFFSET}`,
    ends_at: `${isoDate(new Date(start.getTime() + schedule.collection_days * DAY_MS))}T00:00:00${TASHKENT_OFFSET}`,
    collection_days: schedule.collection_days,
  };
}
