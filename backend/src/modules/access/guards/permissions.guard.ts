import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { requireAdminPrincipal } from '../admin-principal';
import { REQUIRED_PERMISSIONS_METADATA } from '../decorators/require-permissions.decorator';
import type { Permission } from '../permission.enum';

/** Причина 403 в `details.reason`, когда у роли нет права. */
export const MISSING_PERMISSION_REASON = 'missing_permission';

/**
 * Глобальный guard прав: работает после AdminSessionGuard и проверяет `@RequirePermissions`
 * метода и контроллера по правам principal (матрица ролей). Без декоратора — пропускает.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndMerge<Permission[]>(
      REQUIRED_PERMISSIONS_METADATA,
      [context.getHandler(), context.getClass()],
    );
    if (required.length === 0) {
      return true;
    }
    const principal = requireAdminPrincipal(
      context.switchToHttp().getRequest<Request>(),
    );
    const missing = required.filter(
      (permission) => !principal.permissions.has(permission),
    );
    if (missing.length > 0) {
      throw new DomainException(ErrorCode.FORBIDDEN, {
        reason: MISSING_PERMISSION_REASON,
        required: missing,
      });
    }
    return true;
  }
}
