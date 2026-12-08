import { UserRole, UserStatus } from '../../common/enums';
import { isOfficeRole, type OfficeRole } from '../access/permission.enum';
import type { Region } from '../regions/dto/region.dto';
import type { OfficeUser } from './dto/user.dto';
import type { UserState } from './user-rules';
import type { UserRow } from './users.repository';

function officeRole(row: UserRow): OfficeRole {
  if (!isOfficeRole(row.role)) {
    throw new Error(`User ${row.id} is not an office user`);
  }
  return row.role;
}

function officeStatus(row: UserRow): UserStatus.Active | UserStatus.Disabled {
  return row.status === UserStatus.Active
    ? UserStatus.Active
    : UserStatus.Disabled;
}

export function toUserState(
  row: UserRow,
  regionIds: readonly string[],
): UserState {
  return {
    full_name: row.fullName,
    email: row.email,
    role: officeRole(row),
    status: row.status,
    language: row.locale,
    all_regions: row.allRegions,
    region_ids: [...regionIds].sort(),
  };
}

/** Строка БД → ответ API. `now` — чтобы не показывать уже истёкшую блокировку входа. */
export function toOfficeUser(
  row: UserRow,
  regions: readonly Region[],
  now: Date,
): OfficeUser {
  const role = officeRole(row);
  const lockedUntil =
    row.loginLockedUntil !== null && row.loginLockedUntil > now
      ? row.loginLockedUntil
      : null;
  return {
    id: row.id,
    login: row.login ?? '',
    full_name: row.fullName,
    email: row.email,
    role,
    status: officeStatus(row),
    language: row.locale,
    all_regions: role === UserRole.Super || row.allRegions,
    regions: [...regions],
    last_login_at: row.lastLoginAt?.toISOString() ?? null,
    locked_until: lockedUntil?.toISOString() ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}
