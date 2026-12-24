import type { BasketFrequency } from '../../common/enums';
import {
  addDays,
  daysInclusive,
  formatLocalDate,
  isoWeekday,
  parseLocalDate,
} from '../waves/schedule/local-date';
import type { PutBasketScheduleRequest } from './dto/basket-schedule-request.dto';

export interface ScheduleValues {
  frequency: BasketFrequency;
  startDate: string | null;
  startWeekday: number;
  collectionDays: number;
}

/** Запрос расписания → то, что хранится: срок в днях и день недели считаются из дат. */
export function scheduleValuesOf(
  request: PutBasketScheduleRequest,
  defaultDays: number,
): ScheduleValues {
  const { frequency, start_date: startDate, end_date: endDate } = request;
  if (startDate === undefined) {
    if (request.start_weekday === undefined) {
      throw new Error('Schedule without start date and weekday');
    }
    return {
      frequency,
      startDate: null,
      startWeekday: request.start_weekday,
      collectionDays: request.collection_days ?? defaultDays,
    };
  }
  const start = parseLocalDate(startDate);
  return {
    frequency,
    startDate,
    startWeekday: isoWeekday(start),
    collectionDays:
      endDate === undefined
        ? (request.collection_days ?? defaultDays)
        : daysInclusive(start, parseLocalDate(endDate)),
  };
}

/** Последний день сбора первой волны включительно; null — расписание без даты начала. */
export function endDateOf(
  startDate: string | null,
  collectionDays: number,
): string | null {
  return startDate === null
    ? null
    : formatLocalDate(addDays(parseLocalDate(startDate), collectionDays - 1));
}
