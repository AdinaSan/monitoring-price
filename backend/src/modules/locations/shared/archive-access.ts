import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { AdminPrincipal } from '../../access/admin-principal';
import { MISSING_PERMISSION_REASON } from '../../access/guards/permissions.guard';
import { Permission } from '../../access/permission.enum';
import { RecordStatus } from './record-status';

/** Архивные записи видит только тот, кто управляет настройками (`settings.manage`). */
export function canSeeArchived(admin: AdminPrincipal): boolean {
  return admin.permissions.has(Permission.SettingsManage);
}

/** 403 `FORBIDDEN`, если запрошены архивные записи без права. */
export function assertCanSeeArchived(
  status: RecordStatus,
  admin: AdminPrincipal,
): void {
  if (status !== RecordStatus.Active && !canSeeArchived(admin)) {
    throw new DomainException(ErrorCode.FORBIDDEN, {
      reason: MISSING_PERMISSION_REASON,
      required: [Permission.SettingsManage],
    });
  }
}
