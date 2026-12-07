import { UserRole } from '../../common/enums';
import {
  type OfficeRole,
  Permission,
  RegionScopeKind,
} from './permission.enum';

/**
 * Матрица прав — единственный источник правды «роль → права» (ТЗ §2, §5; макет Roles).
 * Guard'ы, `GET /admin/me`, `GET /admin/roles/matrix` и проверки в сервисах читают только её.
 *
 * - Менеджер: ведёт волну в своих регионах — проверка, операторы, экспорт (ТЗ §2, §5).
 * - Утверждающий: финальное «Утверждено» в своих регионах, экспорт; строки не правит.
 * - Суперадмин: всё, все регионы.
 * - Закупка и оборот видны всем офисным ролям (ТЗ §2: «менеджеру, утверждающему и суперадмину»),
 *   но не оператору; право отдельное, чтобы сузить круг одной строкой.
 */
const COMMON_OFFICE_PERMISSIONS = [
  Permission.DashboardView,
  Permission.PhotosView,
  Permission.IndexesView,
  Permission.ExportCreate,
  Permission.PurchasePriceView,
] as const;

interface RolePolicy {
  readonly permissions: ReadonlySet<Permission>;
  readonly regionScope: RegionScopeKind;
}

export const PERMISSION_MATRIX: Readonly<Record<OfficeRole, RolePolicy>> = {
  [UserRole.Manager]: {
    regionScope: RegionScopeKind.Assigned,
    permissions: new Set([
      ...COMMON_OFFICE_PERMISSIONS,
      Permission.ReviewView,
      Permission.ReviewEdit,
      Permission.OperatorsView,
      Permission.OperatorsManage,
    ]),
  },
  [UserRole.Approver]: {
    regionScope: RegionScopeKind.Assigned,
    permissions: new Set([
      ...COMMON_OFFICE_PERMISSIONS,
      Permission.ReviewView,
      Permission.ReviewApprove,
    ]),
  },
  [UserRole.Super]: {
    regionScope: RegionScopeKind.All,
    permissions: new Set(Object.values(Permission)),
  },
};

/** Порядок прав в ответах — как в enum (стабильный для фронтенда и снапшотов). */
const PERMISSION_ORDER: readonly Permission[] = Object.values(Permission);

export function permissionsOf(role: OfficeRole): ReadonlySet<Permission> {
  return PERMISSION_MATRIX[role].permissions;
}

/** Права роли списком в порядке enum. */
export function permissionListOf(role: OfficeRole): Permission[] {
  const granted = permissionsOf(role);
  return PERMISSION_ORDER.filter((permission) => granted.has(permission));
}

export function regionScopeKindOf(role: OfficeRole): RegionScopeKind {
  return PERMISSION_MATRIX[role].regionScope;
}

export function hasPermission(
  role: OfficeRole,
  permission: Permission,
): boolean {
  return permissionsOf(role).has(permission);
}
