import { HttpStatus } from '@nestjs/common';
import { Locale } from '../constants/locale.constants';
import { ErrorCode } from './error-code.enum';
import { ERROR_MESSAGES_EN } from './messages/en';
import { ERROR_MESSAGES_RU } from './messages/ru';
import { ERROR_MESSAGES_UZ } from './messages/uz';

/** HTTP-статус ответа для каждого кода ошибки. */
export const ERROR_HTTP_STATUS: Record<ErrorCode, HttpStatus> = {
  [ErrorCode.BAD_REQUEST]: HttpStatus.BAD_REQUEST,
  [ErrorCode.IDEMPOTENCY_KEY_MISSING]: HttpStatus.BAD_REQUEST,
  [ErrorCode.UNAUTHORIZED]: HttpStatus.UNAUTHORIZED,
  [ErrorCode.SESSION_EXPIRED]: HttpStatus.UNAUTHORIZED,
  [ErrorCode.TELEGRAM_INIT_DATA_INVALID]: HttpStatus.UNAUTHORIZED,
  [ErrorCode.AUTH_INVALID_CREDENTIALS]: HttpStatus.UNAUTHORIZED,
  [ErrorCode.FORBIDDEN]: HttpStatus.FORBIDDEN,
  [ErrorCode.AUTH_ACCESS_DENIED]: HttpStatus.FORBIDDEN,
  [ErrorCode.ORIGIN_NOT_ALLOWED]: HttpStatus.FORBIDDEN,
  [ErrorCode.OPERATOR_NOT_REGISTERED]: HttpStatus.FORBIDDEN,
  [ErrorCode.OPERATOR_REVOKED]: HttpStatus.FORBIDDEN,
  [ErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [ErrorCode.CONFLICT]: HttpStatus.CONFLICT,
  [ErrorCode.TASK_LOCKED]: HttpStatus.CONFLICT,
  [ErrorCode.ROW_VERSION_CONFLICT]: HttpStatus.CONFLICT,
  [ErrorCode.IDEMPOTENCY_REQUEST_IN_PROGRESS]: HttpStatus.CONFLICT,
  [ErrorCode.USER_ALREADY_EXISTS]: HttpStatus.CONFLICT,
  [ErrorCode.LAST_SUPERADMIN]: HttpStatus.CONFLICT,
  [ErrorCode.OPERATOR_PHONE_TAKEN]: HttpStatus.CONFLICT,
  [ErrorCode.INVITATION_ALREADY_ACTIVE]: HttpStatus.CONFLICT,
  [ErrorCode.OPERATOR_STATE_CONFLICT]: HttpStatus.CONFLICT,
  // locations
  [ErrorCode.REGION_CODE_TAKEN]: HttpStatus.CONFLICT,
  [ErrorCode.LOCATION_NAME_TAKEN]: HttpStatus.CONFLICT,
  [ErrorCode.LOCATION_IN_USE]: HttpStatus.CONFLICT,
  // catalog
  [ErrorCode.CATEGORY_HAS_SKUS]: HttpStatus.CONFLICT,
  [ErrorCode.CATALOG_CODE_TAKEN]: HttpStatus.CONFLICT,
  [ErrorCode.CATALOG_ITEM_ARCHIVED]: HttpStatus.CONFLICT,
  [ErrorCode.CATALOG_ITEM_PROTECTED]: HttpStatus.CONFLICT,
  [ErrorCode.PARAMETER_VALUE_INVALID]: HttpStatus.UNPROCESSABLE_ENTITY,
  // waves
  [ErrorCode.BASKET_CODE_TAKEN]: HttpStatus.CONFLICT,
  [ErrorCode.BASKET_ARCHIVED]: HttpStatus.CONFLICT,
  [ErrorCode.BASKET_NO_ACTIVE_VERSION]: HttpStatus.CONFLICT,
  [ErrorCode.BASKET_NOTHING_TO_COLLECT]: HttpStatus.CONFLICT,
  [ErrorCode.WAVE_CLOSED]: HttpStatus.CONFLICT,
  [ErrorCode.TASK_ASSIGNMENT_CONFLICT]: HttpStatus.CONFLICT,
  [ErrorCode.QUEUE_JOB_NOT_FAILED]: HttpStatus.CONFLICT,
  [ErrorCode.ASSIGNMENT_OPERATOR_NOT_ELIGIBLE]: HttpStatus.UNPROCESSABLE_ENTITY,
  // imports
  [ErrorCode.IMPORT_HAS_ERRORS]: HttpStatus.CONFLICT,
  [ErrorCode.IMPORT_ALREADY_APPLIED]: HttpStatus.CONFLICT,
  [ErrorCode.IMPORT_OUTDATED]: HttpStatus.CONFLICT,
  [ErrorCode.IMPORT_EXPIRED]: HttpStatus.GONE,
  [ErrorCode.IMPORT_DISCARDED]: HttpStatus.GONE,
  [ErrorCode.IMPORT_FILE_INVALID]: HttpStatus.UNPROCESSABLE_ENTITY,
  // exports
  [ErrorCode.EXPORT_NOTHING_TO_EXPORT]: HttpStatus.CONFLICT,
  [ErrorCode.GONE]: HttpStatus.GONE,
  [ErrorCode.INVITE_EXPIRED]: HttpStatus.GONE,
  [ErrorCode.PAYLOAD_TOO_LARGE]: HttpStatus.PAYLOAD_TOO_LARGE,
  [ErrorCode.VALIDATION_FAILED]: HttpStatus.UNPROCESSABLE_ENTITY,
  [ErrorCode.IDEMPOTENCY_KEY_REUSED]: HttpStatus.UNPROCESSABLE_ENTITY,
  [ErrorCode.PASSWORD_POLICY_VIOLATION]: HttpStatus.UNPROCESSABLE_ENTITY,
  // locations
  [ErrorCode.LOCATION_ARCHIVED]: HttpStatus.UNPROCESSABLE_ENTITY,
  [ErrorCode.STORE_PAIR_REGION_MISMATCH]: HttpStatus.UNPROCESSABLE_ENTITY,
  [ErrorCode.TOO_MANY_REQUESTS]: HttpStatus.TOO_MANY_REQUESTS,
  [ErrorCode.AUTH_LOCKED]: HttpStatus.TOO_MANY_REQUESTS,
  [ErrorCode.INTERNAL_ERROR]: HttpStatus.INTERNAL_SERVER_ERROR,
  [ErrorCode.SERVICE_UNAVAILABLE]: HttpStatus.SERVICE_UNAVAILABLE,
  // locks
  [ErrorCode.OPERATOR_HAS_ACTIVE_TASK]: HttpStatus.CONFLICT,
  [ErrorCode.TASK_NOT_LOCKED_BY_YOU]: HttpStatus.CONFLICT,
  [ErrorCode.TASK_NOT_AVAILABLE]: HttpStatus.FORBIDDEN,
  [ErrorCode.ROW_LOCKED_BY_OFFICE]: HttpStatus.CONFLICT,
  // photos
  [ErrorCode.PHOTO_FILE_INVALID]: HttpStatus.UNPROCESSABLE_ENTITY,
  [ErrorCode.PHOTO_LINK_INVALID]: HttpStatus.FORBIDDEN,
  [ErrorCode.METRIC_FORMULA_INVALID]: HttpStatus.UNPROCESSABLE_ENTITY,
  [ErrorCode.METRIC_CODE_TAKEN]: HttpStatus.CONFLICT,
};

/** Тексты ошибок по языкам. */
export const ERROR_MESSAGES: Record<Locale, Record<ErrorCode, string>> = {
  [Locale.Ru]: ERROR_MESSAGES_RU,
  [Locale.Uz]: ERROR_MESSAGES_UZ,
  [Locale.En]: ERROR_MESSAGES_EN,
};

/**
 * Код для «чужих» исключений (Nest, Express, terminus), у которых есть только HTTP-статус.
 * Статусы, которых нет в таблице, сводятся к BAD_REQUEST (4xx) или INTERNAL_ERROR (5xx).
 */
const GENERIC_CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
  [HttpStatus.GONE]: ErrorCode.GONE,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ErrorCode.PAYLOAD_TOO_LARGE,
  [HttpStatus.UNPROCESSABLE_ENTITY]: ErrorCode.VALIDATION_FAILED,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.TOO_MANY_REQUESTS,
  [HttpStatus.INTERNAL_SERVER_ERROR]: ErrorCode.INTERNAL_ERROR,
  [HttpStatus.SERVICE_UNAVAILABLE]: ErrorCode.SERVICE_UNAVAILABLE,
};

/** Нижняя граница 5xx как число (для сравнения со статусом из исключения). */
export const SERVER_ERROR_MIN_STATUS: number = HttpStatus.INTERNAL_SERVER_ERROR;

export function isServerErrorStatus(status: number): boolean {
  return status >= SERVER_ERROR_MIN_STATUS;
}

export function errorCodeForStatus(status: number): ErrorCode {
  const known = GENERIC_CODE_BY_STATUS[status];
  if (known) {
    return known;
  }
  return isServerErrorStatus(status)
    ? ErrorCode.INTERNAL_ERROR
    : ErrorCode.BAD_REQUEST;
}
