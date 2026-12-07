import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { HttpHeader } from '../constants/http-headers.constants';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-code.enum';
import { IdempotencyKeyProblem } from './idempotency.constants';

const KeySchema = z.uuid();

/** Значение заголовка `Idempotency-Key` (UUID) или 400 `IDEMPOTENCY_KEY_MISSING` с `details.reason`. */
export function readIdempotencyKey(value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    throw new DomainException(ErrorCode.IDEMPOTENCY_KEY_MISSING, {
      header: HttpHeader.IdempotencyKey,
      reason: IdempotencyKeyProblem.Missing,
    });
  }
  const parsed = KeySchema.safeParse(trimmed);
  if (!parsed.success) {
    throw new DomainException(ErrorCode.IDEMPOTENCY_KEY_MISSING, {
      header: HttpHeader.IdempotencyKey,
      reason: IdempotencyKeyProblem.InvalidFormat,
    });
  }
  return parsed.data.toLowerCase();
}

/**
 * Параметр контроллера: `@IdempotencyKey() key: string`. Документация заголовка —
 * `@ApiIdempotencyKey()` на методе.
 */
export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string =>
    readIdempotencyKey(
      context
        .switchToHttp()
        .getRequest<Request>()
        .get(HttpHeader.IdempotencyKey),
    ),
);
