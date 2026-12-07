import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { APP_PATH_PREFIX } from '../constants/api.constants';

/** Для кого маршрут: от этого зависят авторизация, CSRF и состав полей ответа. */
export enum ApiAudience {
  /** Админка офиса: cookie-сессия, права по матрице. */
  Admin = 'admin',
  /** Mini App оператора: закупка и оборот не отдаются никогда. */
  App = 'app',
  /** Внутренний API для Telegram-бота: сервисный токен, без cookie и CSRF. */
  Internal = 'internal',
}

/** Метаданные контроллера: его аудитория (ставит `@AdminController`). */
export const AUDIENCE_METADATA = 'pm:audience';

/** Метаданные «маршрут без сессии» (вход, выход). */
export const PUBLIC_ROUTE_METADATA = 'pm:public';

/**
 * Аудитория маршрута: метаданные метода/контроллера. Для `/api/v1/app/...` — всегда App,
 * даже если контроллер забыли пометить (защита закупочной цены не зависит от декоратора).
 */
export function resolveAudience(
  reflector: Reflector,
  context: ExecutionContext,
): ApiAudience | undefined {
  const request = context.switchToHttp().getRequest<Request>();
  if (request.originalUrl.startsWith(APP_PATH_PREFIX)) {
    return ApiAudience.App;
  }
  return reflector.getAllAndOverride<ApiAudience | undefined>(
    AUDIENCE_METADATA,
    [context.getHandler(), context.getClass()],
  );
}

export function isPublicRoute(
  reflector: Reflector,
  context: ExecutionContext,
): boolean {
  return (
    reflector.getAllAndOverride<boolean | undefined>(PUBLIC_ROUTE_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]) === true
  );
}
