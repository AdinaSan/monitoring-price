import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { BASKET_LIMITS } from '../../baskets/baskets.constants';
import {
  compareDates,
  daysInclusive,
  type LocalDate,
  parseLocalDate,
} from '../schedule/local-date';

/** Коды ошибок поля `end_date` (`details.fields[].message`, ответ 422). */
export enum WaveEndDateError {
  /** Дата уже прошла: волна закрылась бы сразу (для этого есть закрытие волны). */
  InPast = 'end_date_in_past',
  /** Сбор длиннее предела. */
  TooLong = 'end_date_too_far',
}

export const END_DATE_FIELD = 'end_date';

function invalid(error: WaveEndDateError): DomainException {
  return new DomainException(ErrorCode.VALIDATION_FAILED, {
    fields: [{ path: END_DATE_FIELD, code: error, message: error }],
  });
}

/**
 * Дата окончания → дни сбора от дня старта, включительно. Окончание не раньше сегодня
 * и не дальше предела длительности волны.
 */
export function collectionDaysUntil(
  endDate: string,
  start: LocalDate,
  today: LocalDate,
): number {
  const end = parseLocalDate(endDate);
  if (compareDates(end, today) < 0) {
    throw invalid(WaveEndDateError.InPast);
  }
  const days = daysInclusive(start, end);
  if (days > BASKET_LIMITS.COLLECTION_DAYS_MAX) {
    throw invalid(WaveEndDateError.TooLong);
  }
  return days;
}
