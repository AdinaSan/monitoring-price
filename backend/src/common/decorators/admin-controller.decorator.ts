import { applyDecorators, Controller, SetMetadata } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ADMIN_ROUTE_PREFIX } from '../constants/api.constants';
import {
  ApiAudience,
  AUDIENCE_METADATA,
  PUBLIC_ROUTE_METADATA,
} from '../http/audience';
import { ErrorCode } from '../errors/error-code.enum';
import type { ApiTag } from '../swagger/api-tags';
import { ApiAdminAuth, ApiAdminCsrf } from './api-auth.decorator';
import {
  ApiErrorResponse,
  ApiRateLimitResponse,
} from './api-error-responses.decorator';

/** Путь контроллера админки: `users` → `admin/users`. */
function adminPath(path: string): string {
  return path.length > 0 ? `${ADMIN_ROUTE_PREFIX}/${path}` : ADMIN_ROUTE_PREFIX;
}

/**
 * Контроллер админки: `/api/v1/admin/<path>`, обязательная cookie-сессия (AdminSessionGuard),
 * CSRF-проверка Origin для изменяющих запросов (OriginGuard), права — `@RequirePermissions`
 * на методах. Документирует схему авторизации и ошибки 401/403 для всех методов.
 *
 * @example
 * @AdminController('users', ApiTag.AdminUsers)
 * export class UsersController { … }
 */
export function AdminController(path: string, tag: ApiTag) {
  return applyDecorators(
    Controller(adminPath(path)),
    SetMetadata(AUDIENCE_METADATA, ApiAudience.Admin),
    ApiTags(tag),
    ApiAdminAuth(),
    ApiErrorResponse(ErrorCode.INTERNAL_ERROR),
    ApiRateLimitResponse(),
  );
}

/**
 * Контроллер админки без сессии (вход и выход). CSRF-проверка Origin действует и здесь:
 * чужой сайт не может «залогинить» браузер под своей учётной записью.
 */
export function AdminPublicController(path: string, tag: ApiTag) {
  return applyDecorators(
    Controller(adminPath(path)),
    SetMetadata(AUDIENCE_METADATA, ApiAudience.Admin),
    SetMetadata(PUBLIC_ROUTE_METADATA, true),
    ApiTags(tag),
    ApiAdminCsrf(),
    ApiErrorResponse(ErrorCode.INTERNAL_ERROR),
    ApiRateLimitResponse(),
  );
}
