import type { TFunction } from "i18next";
import {
  REPEAT_PERIOD_DAYS,
  type BasketSchedule,
  type Frequency,
  type PutBasketScheduleRequest,
} from "@/shared/api";
import { addDays, daysBetween } from "@/shared/lib/iso-date";

/** Сроки волн в форме: даты первой волны (`YYYY-MM-DD`, пусто — не выбрана) и повтор. */
export interface WaveDates {
  start: string;
  end: string;
  repeat: Frequency;
}

export type WaveDatesErrors = Partial<Record<"start" | "end", string>>;

export const EMPTY_WAVE_DATES: WaveDates = { start: "", end: "", repeat: "once" };

/** Длина волны в днях, оба дня включительно; `null` — даты выбраны не полностью. */
export function waveLength({ start, end }: Pick<WaveDates, "start" | "end">): number | null {
  return start === "" || end === "" ? null : daysBetween(start, end) + 1;
}

/** Последний допустимый день сбора: волны одной корзины не должны накладываться. */
export function lastAllowedEnd(start: string, repeat: Frequency): string {
  return addDays(start, REPEAT_PERIOD_DAYS[repeat] - 1);
}

/** Сдвиг начала переносит окончание с той же длиной волны. */
export function withStart(dates: WaveDates, start: string): WaveDates {
  const length = waveLength(dates);
  return { ...dates, start, end: length === null ? "" : addDays(start, length - 1) };
}

export function datesOf(schedule: BasketSchedule | null): WaveDates {
  if (!schedule) return EMPTY_WAVE_DATES;
  return {
    start: schedule.start_date ?? "",
    end: schedule.end_date ?? "",
    repeat: schedule.frequency,
  };
}

/** Расписание задано по-старому — днём недели, без даты начала. */
export function isWeekdaySchedule(schedule: BasketSchedule | null): schedule is BasketSchedule {
  return schedule?.start_date === null;
}

export function waveDatesErrors(dates: WaveDates, t: TFunction): WaveDatesErrors {
  if (dates.start === "") return { start: t("baskets.err_start") };
  const length = waveLength(dates);
  if (length === null) return { end: t("baskets.err_end") };
  if (length < 1) return { end: t("baskets.err_end_before") };
  const limit = REPEAT_PERIOD_DAYS[dates.repeat];
  return length > limit ? { end: t("baskets.err_too_long_wave", { count: limit }) } : {};
}

export function datesToRequest(dates: WaveDates, active: boolean): PutBasketScheduleRequest {
  return {
    frequency: dates.repeat,
    start_date: dates.start,
    end_date: dates.end,
    is_active: active,
  };
}

/** Действующие сроки корзины как запрос: меняется только выключатель (и у старого расписания по дню недели). */
export function scheduleToRequest(
  schedule: BasketSchedule,
  active: boolean,
): PutBasketScheduleRequest {
  return isWeekdaySchedule(schedule)
    ? {
        frequency: schedule.frequency,
        start_weekday: schedule.start_weekday,
        collection_days: schedule.collection_days,
        is_active: active,
      }
    : datesToRequest(datesOf(schedule), active);
}
