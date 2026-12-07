import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  HttpHeader,
  REQUEST_ID_MAX_LENGTH,
  REQUEST_ID_PATTERN,
} from '../constants/http-headers.constants';

const REQUEST_ID_HEADER_KEY = HttpHeader.RequestId.toLowerCase();

/** Можно ли доверять присланному клиентом идентификатору запроса. */
export function isValidRequestId(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= REQUEST_ID_MAX_LENGTH &&
    REQUEST_ID_PATTERN.test(value)
  );
}

/**
 * Генератор request-id для pino-http: берёт X-Request-Id клиента (если он корректный)
 * или создаёт UUID и возвращает его в заголовке ответа.
 */
export function resolveRequestId(
  request: IncomingMessage,
  response: ServerResponse,
): string {
  const incoming = request.headers[REQUEST_ID_HEADER_KEY];
  const requestId =
    typeof incoming === 'string' && isValidRequestId(incoming)
      ? incoming
      : randomUUID();
  response.setHeader(HttpHeader.RequestId, requestId);
  return requestId;
}
