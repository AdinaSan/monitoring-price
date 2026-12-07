import type { ErrorDetails, ErrorResponse } from '../dto/error-response.dto';
import { buildErrorBody } from '../errors/error-body';
import { ErrorCode } from '../errors/error-code.enum';

/**
 * Примеры `details` для документации. Только иллюстрация формата:
 * фактические поля задаёт эндпоинт, который бросает ошибку.
 */
const EXAMPLE_DETAILS: Partial<Record<ErrorCode, ErrorDetails>> = {
  [ErrorCode.BAD_REQUEST]: {
    reason: 'Unexpected token } in JSON at position 12',
  },
  [ErrorCode.VALIDATION_FAILED]: {
    fields: [
      {
        path: 'shelf_price',
        code: 'too_small',
        message: 'Too small: expected number to be >0',
      },
      {
        path: 'availability',
        code: 'invalid_value',
        message: 'Invalid option: expected one of "in"|"oos"|"analog"',
      },
    ],
  },
  [ErrorCode.TASK_LOCKED]: {
    task_id: '01938a52-7c1e-7d4a-9a0e-3f5b2c8d1e40',
    locked_by_name: 'Азиз Каримов',
    locked_until: '2026-12-05T15:30:00+05:00',
  },
  [ErrorCode.IMPORT_HAS_ERRORS]: { rows_with_errors: 3, errors_total: 4 },
  [ErrorCode.IMPORT_OUTDATED]: { reason: 'active_version_changed' },
  [ErrorCode.ROW_VERSION_CONFLICT]: {
    row_id: '01938a52-7c1e-7d4a-9a0e-3f5b2c8d1e41',
    updated_at: '2026-12-05T10:12:45+05:00',
  },
};

/** Пример тела ошибки для Swagger: тексты из каталога, details — пример или заданные. */
export function buildErrorExample(
  code: ErrorCode,
  details?: ErrorDetails,
): ErrorResponse {
  return buildErrorBody(code, details ?? EXAMPLE_DETAILS[code] ?? null);
}
