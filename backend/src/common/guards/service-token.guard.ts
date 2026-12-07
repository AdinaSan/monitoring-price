import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppConfigService } from '../../config/app-config.service';
import { HttpHeader } from '../constants/http-headers.constants';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-code.enum';
import { secretsEqual } from '../security/opaque-token';

/**
 * Сервисный токен внутреннего API (бот → бэкенд): заголовок `X-Internal-Token` сравнивается
 * с INTERNAL_API_TOKEN за постоянное время. Нет заголовка, не совпал или токен не настроен
 * на сервере — 401 `UNAUTHORIZED` (закрыто по умолчанию). Cookie и CSRF здесь не участвуют.
 */
@Injectable()
export class ServiceTokenGuard implements CanActivate {
  private readonly logger = new Logger(ServiceTokenGuard.name);

  constructor(private readonly config: AppConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const received = request.get(HttpHeader.InternalToken);
    const expected = this.config.get('INTERNAL_API_TOKEN');
    if (expected === undefined) {
      this.logger.error(
        'INTERNAL_API_TOKEN is not set: internal API is closed',
      );
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    if (received === undefined || !secretsEqual(received, expected)) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    return true;
  }
}
