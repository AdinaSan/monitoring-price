import { addDays, daysBetween, isoWeekday } from "@/shared/lib/iso-date";
import type { BasketSchedule, PutBasketScheduleRequest } from "../types";
import { REPEAT_PERIOD_DAYS } from "../types";
import { MOCK_NOW_ISO } from "./common";
import { validationError } from "./staff-validation";

/** Срок сбора по умолчанию для повтора: параметры `collection_days_*` (Q-08). */
const DEFAULT_DAYS = { once: 3, week: 3, two_weeks: 5, month: 7 } as const;

function invalid(path: string, message: string) {
  return validationError([{ path, code: "custom", message }]);
}

/** Запрос расписания → расписание корзины: дата окончания включительно, как на сервере. */
export function mockSchedule(body: PutBasketScheduleRequest): BasketSchedule {
  const { frequency, start_date: start, end_date: end } = body;
  const fallback = DEFAULT_DAYS[frequency];
  if (start === undefined && (frequency === "once" || body.start_weekday === undefined)) {
    throw invalid("start_date", "start_required");
  }
  if (start !== undefined && end !== undefined) {
    const days = daysBetween(start, end) + 1;
    if (days < 1) throw invalid("end_date", "end_before_start");
    if (days > REPEAT_PERIOD_DAYS[frequency]) throw invalid("end_date", "longer_than_period");
  }
  const days =
    start !== undefined && end !== undefined
      ? daysBetween(start, end) + 1
      : (body.collection_days ?? fallback);
  return {
    frequency,
    start_date: start ?? null,
    end_date: start === undefined ? null : addDays(start, days - 1),
    start_weekday: start === undefined ? (body.start_weekday ?? 1) : isoWeekday(start),
    collection_days: days,
    collection_days_default: fallback,
    is_active: body.is_active,
    updated_at: MOCK_NOW_ISO,
  };
}
