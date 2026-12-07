import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  ApiAudience,
  isPublicRoute,
  resolveAudience,
} from '../../../common/http/audience';
import { AccessService } from '../../access/access.service';
import { attachAdminPrincipal } from '../../access/admin-principal';
import { SessionCookie } from '../session-cookie';
import { SessionsService } from '../sessions.service';

/**
 * Глобальный guard сессии админки: для маршрутов `@AdminController` (кроме публичных — вход, выход)
 * читает cookie, проверяет и продлевает сессию, собирает principal (роль, права, регионы)
 * и кладёт его в запрос. Нет cookie — 401 `UNAUTHORIZED`; истекла — 401 `SESSION_EXPIRED`
 * и cookie удаляется.
 */
@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly access: AccessService,
    private readonly cookie: SessionCookie,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      resolveAudience(this.reflector, context) !== ApiAudience.Admin ||
      isPublicRoute(this.reflector, context)
    ) {
      return true;
    }
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const token = this.cookie.read(request);
    if (token === undefined) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    const session = await this.authenticate(token, response);
    if (session.renewedUntil !== null && session.remember) {
      this.cookie.write(response, token, session.renewedUntil);
    }
    attachAdminPrincipal(
      request,
      await this.access.principalFor({
        userId: session.userId,
        sessionId: session.sessionId,
        role: session.role,
      }),
    );
    return true;
  }

  private async authenticate(token: string, response: Response) {
    try {
      return await this.sessions.authenticate(token);
    } catch (error: unknown) {
      if (error instanceof DomainException) {
        this.cookie.clear(response);
      }
      throw error;
    }
  }
}
