import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { OfficeRole, Permission } from './permission.enum';
import type { RegionScope } from './region-scope';

/**
 * Кто выполняет запрос админки. Создаётся guard'ом сессии на каждый запрос
 * по актуальным роли и регионам из БД (изменение роли действует сразу, без перелогина).
 */
export interface AdminPrincipal {
  readonly userId: string;
  readonly sessionId: string;
  readonly role: OfficeRole;
  readonly permissions: ReadonlySet<Permission>;
  readonly regionScope: RegionScope;
}

/** Привязка principal к объекту запроса без расширения типов Express. */
const principals = new WeakMap<object, AdminPrincipal>();

export function attachAdminPrincipal(
  request: object,
  principal: AdminPrincipal,
): void {
  principals.set(request, principal);
}

export function findAdminPrincipal(
  request: object,
): AdminPrincipal | undefined {
  return principals.get(request);
}

/** Principal запроса или 401 `UNAUTHORIZED` (маршрут без guard'а сессии — ошибка разработчика). */
export function requireAdminPrincipal(request: object): AdminPrincipal {
  const principal = principals.get(request);
  if (!principal) {
    throw new DomainException(ErrorCode.UNAUTHORIZED);
  }
  return principal;
}
