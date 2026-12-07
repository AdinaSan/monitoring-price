import { Locale } from '../constants/locale.constants';
import type { ErrorDetails, ErrorResponse } from '../dto/error-response.dto';
import { ERROR_MESSAGES } from './error-catalog';
import type { ErrorCode } from './error-code.enum';

/** Собирает тело ошибки в едином формате из кода каталога. */
export function buildErrorBody(
  code: ErrorCode,
  details: ErrorDetails = null,
): ErrorResponse {
  return {
    code,
    message_ru: ERROR_MESSAGES[Locale.Ru][code],
    message_uz: ERROR_MESSAGES[Locale.Uz][code],
    message_en: ERROR_MESSAGES[Locale.En][code],
    details,
  };
}
