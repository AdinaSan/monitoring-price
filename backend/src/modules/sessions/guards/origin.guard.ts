import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { HttpHeader } from '../../../common/constants/http-headers.constants';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { ApiAudience, resolveAudience } from '../../../common/http/audience';
import { AppConfigService } from '../../../config/app-config.service';
import { isOriginAllowed, originOf, SAFE_HTTP_METHODS } from './origin-policy';

/**
 * Глобальный CSRF-guard админки: POST/PUT/PATCH/DELETE (включая вход и выход) принимаются,
 * только если Origin (или Referer) — адрес из CORS_ORIGINS или сам API.
 * Иначе 403 `ORIGIN_NOT_ALLOWED`. Правила — `isOriginAllowed`.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: AppConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (
      SAFE_HTTP_METHODS.has(request.method) ||
      resolveAudience(this.reflector, context) !== ApiAudience.Admin
    ) {
      return true;
    }
    const allowed = isOriginAllowed({
      origin:
        request.get(HttpHeader.Origin) ??
        originOf(request.get(HttpHeader.Referer)),
      allowedOrigins: this.config.get('CORS_ORIGINS'),
      host: request.get(HttpHeader.Host),
    });
    if (!allowed) {
      throw new DomainException(ErrorCode.ORIGIN_NOT_ALLOWED);
    }
    return true;
  }
}
