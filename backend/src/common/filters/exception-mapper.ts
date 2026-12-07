import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorDetails, ErrorResponse } from '../dto/error-response.dto';
import { DomainException } from '../errors/domain.exception';
import { buildErrorBody } from '../errors/error-body';
import {
  errorCodeForStatus,
  isServerErrorStatus,
  SERVER_ERROR_MIN_STATUS,
} from '../errors/error-catalog';
import { ErrorCode } from '../errors/error-code.enum';
import { isRecord } from '../utils/is-record';

export interface MappedError {
  status: number;
  body: ErrorResponse;
  /** Заголовки ответа (только у DomainException, например `Retry-After`). */
  headers: Readonly<Record<string, string>>;
}

const NO_HEADERS: Readonly<Record<string, string>> = {};

/** Ключи стандартного тела HttpException от Nest: `{ statusCode, message, error }`. */
const NEST_DEFAULT_BODY_KEY = 'statusCode';

/**
 * Приводит любое исключение к единому формату ошибки.
 * - DomainException — код и детали как есть;
 * - HttpException (Nest, terminus) — код по HTTP-статусу, для 4xx причина в details.reason;
 * - ошибки http-errors (body-parser: битый JSON, слишком большое тело) — как HttpException;
 * - всё остальное — 500 INTERNAL_ERROR без деталей (стек не уходит клиенту).
 */
export function mapException(exception: unknown): MappedError {
  if (exception instanceof DomainException) {
    return {
      status: exception.getStatus(),
      body: buildErrorBody(exception.code, exception.details),
      headers: exception.headers,
    };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return {
      status,
      body: buildErrorBody(
        errorCodeForStatus(status),
        extractHttpDetails(exception.getResponse(), status),
      ),
      headers: NO_HEADERS,
    };
  }
  const exposedStatus = getExposedHttpErrorStatus(exception);
  if (exposedStatus !== undefined) {
    return {
      status: exposedStatus,
      body: buildErrorBody(errorCodeForStatus(exposedStatus)),
      headers: NO_HEADERS,
    };
  }
  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    body: buildErrorBody(ErrorCode.INTERNAL_ERROR),
    headers: NO_HEADERS,
  };
}

/** Нужно ли писать исключение в лог как ошибку сервера. */
export function isUnexpectedException(
  exception: unknown,
  status: number,
): boolean {
  if (exception instanceof HttpException) {
    return status === SERVER_ERROR_MIN_STATUS;
  }
  return isServerErrorStatus(status);
}

function extractHttpDetails(
  response: string | object,
  status: number,
): ErrorDetails {
  if (isRecord(response) && !(NEST_DEFAULT_BODY_KEY in response)) {
    // Нестандартное тело (например, результат health-проверок terminus) — отдаём как details.
    return response;
  }
  if (isServerErrorStatus(status)) {
    return null;
  }
  const reason = isRecord(response) ? response.message : response;
  return reason === undefined ? null : { reason };
}

/**
 * Ошибки пакета http-errors (их бросает body-parser) несут `status` и `expose: true`,
 * если текст безопасно показывать клиенту.
 */
function getExposedHttpErrorStatus(exception: unknown): number | undefined {
  if (!(exception instanceof Error) || !isRecord(exception)) {
    return undefined;
  }
  const { status, expose } = exception;
  return typeof status === 'number' && expose === true ? status : undefined;
}
