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
import {
  ApiAudience,
  isPublicRoute,
  resolveAudience,
} from '../../../common/http/audience';
import { attachOperatorPrincipal } from '../app-principal';
import { AppSessionsService } from '../app-sessions.service';

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

/** Токен из `Authorization: Bearer <token>` или `undefined`. */
export function readBearerToken(request: Request): string | undefined {
  const header = request.get(HttpHeader.Authorization);
  return header === undefined ? undefined : BEARER_PATTERN.exec(header)?.[1];
}

/**
 * Глобальный guard Mini App: все маршруты `/api/v1/app/**`, кроме публичных (`POST /app/auth/telegram`),
 * требуют Bearer-сессию. Проверка — на каждом запросе по БД, поэтому отключение оператора
 * действует сразу. Нет токена — 401 `UNAUTHORIZED`.
 */
@Injectable()
export class AppSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: AppSessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      resolveAudience(this.reflector, context) !== ApiAudience.App ||
      isPublicRoute(this.reflector, context)
    ) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request>();
    const token = readBearerToken(request);
    if (token === undefined) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    attachOperatorPrincipal(request, await this.sessions.authenticate(token));
    return true;
  }
}
