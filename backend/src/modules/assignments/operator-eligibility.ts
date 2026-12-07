import { UserRole, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { UserRow } from './assignments.repository';

/** Почему оператора нельзя назначить на маркет (`details.reason` ошибки 422). */
export enum IneligibleReason {
  NotOperator = 'not_operator',
  OperatorDisabled = 'operator_disabled',
  RegionMismatch = 'region_mismatch',
}

/**
 * Назначить на маркет можно оператора (роль `operator`, не в архиве) в статусе `active` или
 * `invited` (Q-34: назначают заранее, до входа), работающего в регионе маркета.
 * Нет пользователя — 404 (`details.field = operator_id`), иначе 422 `ASSIGNMENT_OPERATOR_NOT_ELIGIBLE`.
 */
export function assertEligibleOperator(
  operator: { user: UserRow; regionIds: readonly string[] } | undefined,
  storeRegionId: string,
): void {
  if (operator === undefined || operator.user.archivedAt !== null) {
    throw new DomainException(ErrorCode.NOT_FOUND, { field: 'operator_id' });
  }
  const reason =
    operator.user.role !== UserRole.Operator
      ? IneligibleReason.NotOperator
      : operator.user.status === UserStatus.Disabled
        ? IneligibleReason.OperatorDisabled
        : operator.regionIds.includes(storeRegionId)
          ? null
          : IneligibleReason.RegionMismatch;
  if (reason !== null) {
    throw new DomainException(ErrorCode.ASSIGNMENT_OPERATOR_NOT_ELIGIBLE, {
      reason,
      region_id: storeRegionId,
    });
  }
}
