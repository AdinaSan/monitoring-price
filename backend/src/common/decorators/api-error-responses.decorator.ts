import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { Locale } from '../constants/locale.constants';
import {
  type ErrorDetails,
  ErrorResponseSchema,
} from '../dto/error-response.dto';
import { ERROR_HTTP_STATUS, ERROR_MESSAGES } from '../errors/error-catalog';
import { ErrorCode } from '../errors/error-code.enum';
import { buildErrorExample } from '../swagger/error-examples';

/** Ошибки, которые может вернуть любой эндпоинт с входными данными. */
const STANDARD_ERROR_CODES = [
  ErrorCode.VALIDATION_FAILED,
  ErrorCode.INTERNAL_ERROR,
] as const;

export interface ApiErrorResponseOptions {
  /** Пример `details` именно для этого эндпоинта (по умолчанию — из каталога примеров). */
  details?: ErrorDetails;
  /** Когда эндпоинт возвращает эту ошибку (бизнес-правило). По умолчанию — текст из каталога. */
  description?: string;
}

/**
 * Документирует одну ошибку из каталога: HTTP-статус, схема ErrorResponse и пример.
 * Несколько кодов с одним статусом объединяются в один ответ с несколькими примерами.
 */
export function ApiErrorResponse(
  code: ErrorCode,
  options: ApiErrorResponseOptions = {},
) {
  const reason = options.description ?? ERROR_MESSAGES[Locale.Ru][code];
  return ApiResponse({
    status: ERROR_HTTP_STATUS[code],
    description: `\`${code}\` — ${reason}`,
    standardSchema: ErrorResponseSchema,
    examples: {
      [code]: {
        summary: code,
        value: buildErrorExample(code, options.details),
      },
    },
  });
}

/** Документирует перечисленные ошибки каталога (без дублей). */
export function ApiErrorResponses(...codes: readonly ErrorCode[]) {
  const unique = [...new Set(codes)];
  return applyDecorators(...unique.map((code) => ApiErrorResponse(code)));
}

/**
 * Стандартный набор ошибок эндпоинта с входом (422 VALIDATION_FAILED, 500)
 * плюс специфичные коды: `@ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.TASK_LOCKED)`.
 * 401/403 добавляют декораторы авторизации (ApiAdminAuth и др.).
 */
export function ApiStandardErrors(...codes: readonly ErrorCode[]) {
  return ApiErrorResponses(...STANDARD_ERROR_CODES, ...codes);
}

/**
 * 429 `TOO_MANY_REQUESTS` (BE-6.02): лимит частоты по IP за окно RATE_LIMIT_WINDOW_MS —
 * RATE_LIMIT_MAX для обычных эндпоинтов, RATE_LIMIT_AUTH_MAX для входа, RATE_LIMIT_INTERNAL_MAX
 * для внутреннего API бота. Заголовок `Retry-After` — через сколько секунд повторить.
 */
export function ApiRateLimitResponse() {
  return ApiErrorResponse(ErrorCode.TOO_MANY_REQUESTS, {
    description:
      'Слишком много запросов с одного адреса за окно RATE_LIMIT_WINDOW_MS; повторите через `Retry-After` секунд.',
  });
}
