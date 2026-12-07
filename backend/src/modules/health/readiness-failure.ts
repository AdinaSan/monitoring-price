import { HttpException } from '@nestjs/common';
import type { HealthCheckResult } from '@nestjs/terminus';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';

/** Публичный итог проверки: только статус каждой зависимости, без текста ошибок драйверов. */
export type ReadinessSummary = Record<string, 'up' | 'down'>;

function isHealthResult(value: unknown): value is HealthCheckResult {
  return typeof value === 'object' && value !== null && 'details' in value;
}

function summarize(result: HealthCheckResult): ReadinessSummary {
  return Object.fromEntries(
    Object.entries(result.details).map(([key, check]) => [
      key,
      check.status === 'up' ? 'up' : 'down',
    ]),
  );
}

/**
 * Отказ readiness (BE-6.02): наружу — 503 `SERVICE_UNAVAILABLE` со статусами `up`/`down`,
 * полный результат terminus (тексты ошибок PostgreSQL/Redis, пути диска) — только в лог через `cause`.
 */
export function readinessFailure(error: unknown): unknown {
  if (!(error instanceof HttpException)) return error;
  const body = error.getResponse();
  if (!isHealthResult(body)) return error;
  return new DomainException(
    ErrorCode.SERVICE_UNAVAILABLE,
    { status: 'error', checks: summarize(body) },
    { cause: error },
  );
}
