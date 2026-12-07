import {
  applyDecorators,
  Controller,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  APP_ROUTE_PREFIX,
  INTERNAL_BOT_ROUTE_PREFIX,
} from '../constants/api.constants';
import { ErrorCode } from '../errors/error-code.enum';
import { ServiceTokenGuard } from '../guards/service-token.guard';
import { RateLimit, RateLimitTier } from '../rate-limit/rate-limit.decorator';
import {
  ApiAudience,
  AUDIENCE_METADATA,
  PUBLIC_ROUTE_METADATA,
} from '../http/audience';
import type { ApiTag } from '../swagger/api-tags';
import { ApiMiniAppAuth, ApiServiceAuth } from './api-auth.decorator';
import {
  ApiErrorResponse,
  ApiRateLimitResponse,
} from './api-error-responses.decorator';

function prefixed(prefix: string, path: string): string {
  return path.length > 0 ? `${prefix}/${path}` : prefix;
}

/**
 * Контроллер Mini App: `/api/v1/app/<path>`, обязательная Bearer-сессия (глобальный AppSessionGuard),
 * документация схемы `miniAppSession` и ошибок 401/403 для всех методов.
 * Оператор запроса — `@CurrentOperator()`.
 */
export function AppController(path: string, tag: ApiTag) {
  return applyDecorators(
    Controller(prefixed(APP_ROUTE_PREFIX, path)),
    SetMetadata(AUDIENCE_METADATA, ApiAudience.App),
    ApiTags(tag),
    ApiMiniAppAuth(),
    ApiErrorResponse(ErrorCode.INTERNAL_ERROR),
    ApiRateLimitResponse(),
  );
}

/** Контроллер Mini App без сессии (вход по initData). */
export function AppPublicController(path: string, tag: ApiTag) {
  return applyDecorators(
    Controller(prefixed(APP_ROUTE_PREFIX, path)),
    SetMetadata(AUDIENCE_METADATA, ApiAudience.App),
    SetMetadata(PUBLIC_ROUTE_METADATA, true),
    ApiTags(tag),
    ApiErrorResponse(ErrorCode.INTERNAL_ERROR),
    ApiRateLimitResponse(),
  );
}

/**
 * Контроллер внутреннего API для Telegram-бота: `/api/v1/internal/bot/<path>`, сервисный токен
 * `X-Internal-Token` (ServiceTokenGuard), без cookie, CSRF и сессий пользователей.
 */
export function InternalBotController(path: string, tag: ApiTag) {
  return applyDecorators(
    Controller(prefixed(INTERNAL_BOT_ROUTE_PREFIX, path)),
    SetMetadata(AUDIENCE_METADATA, ApiAudience.Internal),
    UseGuards(ServiceTokenGuard),
    RateLimit(RateLimitTier.Internal),
    ApiTags(tag),
    ApiServiceAuth(),
    ApiErrorResponse(ErrorCode.INTERNAL_ERROR),
    ApiRateLimitResponse(),
  );
}
