import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';
import type { Permission } from '../permission.enum';

export const REQUIRED_PERMISSIONS_METADATA = 'pm:required-permissions';

/** Расширение OpenAPI с правами метода: фронтенд и ревьюер видят их рядом с эндпоинтом. */
export const REQUIRED_PERMISSIONS_EXTENSION = 'x-required-permissions';

/**
 * Права, без которых метод админки недоступен (все перечисленные, логическое «И»).
 * Проверяет PermissionsGuard по матрице ролей; нет права → 403 `FORBIDDEN`
 * с `details: { reason: 'missing_permission', required: [...] }`.
 *
 * @example @RequirePermissions(Permission.UsersManage)
 */
export function RequirePermissions(...permissions: Permission[]) {
  return applyDecorators(
    SetMetadata(REQUIRED_PERMISSIONS_METADATA, permissions),
    ApiExtension(REQUIRED_PERMISSIONS_EXTENSION, permissions),
  );
}
