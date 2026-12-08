import type { Locale } from '../../common/constants/locale.constants';
import { UserRole, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { OfficeRole } from '../access/permission.enum';
import { AuditAction } from '../audit/audit.enums';
import type { FieldChange } from '../audit/audit-diff';

/** Состояние сотрудника, которое меняет суперадмин (и которое пишется в аудит). */
export interface UserState extends Record<string, unknown> {
  full_name: string;
  email: string | null;
  role: OfficeRole;
  status: UserStatus;
  language: Locale;
  all_regions: boolean;
  region_ids: string[];
}

export const AUDITED_USER_FIELDS = [
  'full_name',
  'email',
  'role',
  'status',
  'language',
  'all_regions',
  'region_ids',
] as const;

/** «Все регионы» имеет смысл только у менеджера и утверждающего: суперадмин видит всё и так. */
export function normalizeAllRegions(
  role: OfficeRole,
  allRegions: boolean,
): boolean {
  return role !== UserRole.Super && allRegions;
}

/** Суперадмину регионы не назначаются (видит все); остальным нужен хотя бы один. */
export function normalizeRegionIds(
  role: OfficeRole,
  regionIds: string[],
): string[] {
  return role === UserRole.Super ? [] : regionIds;
}

/** 422 `VALIDATION_FAILED` по полю `region_ids`, если у менеджера/утверждающего нет регионов. */
export function assertRegionsAssigned(
  role: OfficeRole,
  regionIds: readonly string[],
): void {
  if (role !== UserRole.Super && regionIds.length === 0) {
    throw new DomainException(ErrorCode.VALIDATION_FAILED, {
      fields: [
        {
          path: 'region_ids',
          code: 'too_small',
          message: 'At least one region is required for this role',
        },
      ],
    });
  }
}

/** Изменение убирает активного суперадмина (понижение роли или отключение). */
export function removesActiveSuperadmin(
  before: UserState,
  after: UserState,
): boolean {
  const wasActiveSuper =
    before.role === UserRole.Super && before.status === UserStatus.Active;
  const staysActiveSuper =
    after.role === UserRole.Super && after.status === UserStatus.Active;
  return wasActiveSuper && !staysActiveSuper;
}

/** 409 `LAST_SUPERADMIN`, если после изменения не останется ни одного активного суперадмина. */
export function assertNotLastSuperadmin(
  before: UserState,
  after: UserState,
  otherActiveSuperadmins: number,
): void {
  if (removesActiveSuperadmin(before, after) && otherActiveSuperadmins === 0) {
    throw new DomainException(ErrorCode.LAST_SUPERADMIN);
  }
}

/** Код действия аудита по diff: статус важнее роли и регионов, они — важнее прочего. */
export function auditActionForUpdate(
  diff: Record<string, FieldChange>,
): AuditAction {
  const status = diff.status;
  if (status !== undefined) {
    return status.new === UserStatus.Disabled
      ? AuditAction.Disable
      : AuditAction.Enable;
  }
  if (diff.role !== undefined || diff.region_ids !== undefined) {
    return AuditAction.RoleChange;
  }
  return AuditAction.Update;
}
