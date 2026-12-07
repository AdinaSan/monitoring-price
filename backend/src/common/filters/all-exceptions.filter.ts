import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { reportError } from '../monitoring/error-reporting';
import { isUnexpectedException, mapException } from './exception-mapper';

const UNEXPECTED_ERROR_LOG_MESSAGE = 'Unhandled exception';

/**
 * Глобальный фильтр: любое исключение превращается в ответ
 * `{ code, message_ru, message_uz, message_en, details }`.
 * Неожиданные ошибки пишутся в лог со стеком; клиент получает 500 без подробностей.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body, headers } = mapException(exception);
    if (isUnexpectedException(exception, status)) {
      this.logger.error(exception, UNEXPECTED_ERROR_LOG_MESSAGE);
      reportError(exception, { kind: 'http' });
    }
    const response: unknown = host.switchToHttp().getResponse();
    const { httpAdapter } = this.httpAdapterHost;
    for (const [name, value] of Object.entries(headers)) {
      httpAdapter.setHeader(response, name, value);
    }
    httpAdapter.reply(response, body, status);
  }
}
