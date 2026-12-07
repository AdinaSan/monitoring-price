import { HttpException } from '@nestjs/common';
import type { ErrorDetails } from '../dto/error-response.dto';
import { buildErrorBody } from './error-body';
import { ERROR_HTTP_STATUS } from './error-catalog';
import type { ErrorCode } from './error-code.enum';

/** Заголовки ответа, которые фильтр ставит вместе с телом ошибки (например, `Retry-After`). */
export type DomainExceptionHeaders = Readonly<Record<string, string>>;

export interface DomainExceptionOptions {
  /** Исходная ошибка — попадает в лог, но не в ответ клиенту. */
  cause?: unknown;
  /** Дополнительные заголовки ответа. */
  headers?: DomainExceptionHeaders;
}

/**
 * Доменное исключение: код из каталога + необязательные детали.
 * HTTP-статус и тексты на трёх языках берутся из каталога ошибок.
 *
 * @example throw new DomainException(ErrorCode.TASK_LOCKED, { locked_by: 'Азиз К.' });
 */
export class DomainException extends HttpException {
  readonly headers: DomainExceptionHeaders;

  constructor(
    readonly code: ErrorCode,
    readonly details: ErrorDetails = null,
    options: DomainExceptionOptions = {},
  ) {
    super(buildErrorBody(code, details), ERROR_HTTP_STATUS[code], {
      cause: options.cause,
    });
    this.name = DomainException.name;
    this.headers = options.headers ?? {};
  }
}
