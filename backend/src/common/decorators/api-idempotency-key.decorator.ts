import { applyDecorators } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import { HttpHeader } from '../constants/http-headers.constants';
import { ErrorCode } from '../errors/error-code.enum';
import { ApiErrorResponses } from './api-error-responses.decorator';

const IDEMPOTENCY_KEY_EXAMPLE = '5b0f8e1c-4a7d-4f62-9c1e-2d3b4a5c6d7e';

const IDEMPOTENCY_KEY_DESCRIPTION = [
  'Ключ идемпотентности (UUID), который клиент генерирует один раз на операцию',
  'и повторяет при каждой повторной отправке (офлайн-очередь Mini App, ретраи).',
  'Повтор с тем же ключом и теми же данными возвращает сохранённый результат без повторного выполнения.',
  'Тот же ключ с другими данными — 422 `IDEMPOTENCY_KEY_REUSED`;',
  'пока первый запрос выполняется — 409 `IDEMPOTENCY_REQUEST_IN_PROGRESS`.',
].join(' ');

/** Документирует обязательный заголовок Idempotency-Key и связанные с ним ошибки. */
export function ApiIdempotencyKey() {
  return applyDecorators(
    ApiHeader({
      name: HttpHeader.IdempotencyKey,
      required: true,
      description: IDEMPOTENCY_KEY_DESCRIPTION,
      schema: { type: 'string', format: 'uuid' },
      example: IDEMPOTENCY_KEY_EXAMPLE,
    }),
    ApiErrorResponses(
      ErrorCode.IDEMPOTENCY_KEY_MISSING,
      ErrorCode.IDEMPOTENCY_KEY_REUSED,
      ErrorCode.IDEMPOTENCY_REQUEST_IN_PROGRESS,
    ),
  );
}
