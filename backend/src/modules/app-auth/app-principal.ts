import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { AuthenticatedOperator } from './app-sessions.service';

/** Кто выполняет запрос Mini App: ставит AppSessionGuard после проверки Bearer-токена. */
const principals = new WeakMap<object, AuthenticatedOperator>();

export function attachOperatorPrincipal(
  request: object,
  principal: AuthenticatedOperator,
): void {
  principals.set(request, principal);
}

/** Principal запроса или 401 `UNAUTHORIZED` (маршрут без guard'а — ошибка разработчика). */
export function requireOperatorPrincipal(
  request: object,
): AuthenticatedOperator {
  const principal = principals.get(request);
  if (!principal) {
    throw new DomainException(ErrorCode.UNAUTHORIZED);
  }
  return principal;
}

/** Параметр контроллера Mini App: `@CurrentOperator() operator: AuthenticatedOperator`. */
export const CurrentOperator = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedOperator =>
    requireOperatorPrincipal(context.switchToHttp().getRequest<Request>()),
);
