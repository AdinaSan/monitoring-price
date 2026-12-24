import { Injectable } from '@nestjs/common';
import { UserRole, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import type { RegionScope } from '../access/region-scope';
import {
  type OperatorRecord,
  OperatorsRepository,
} from './operators.repository';

/** Уникальный индекс телефона среди неархивных пользователей (схема users). */
const PHONE_UNIQUE_INDEX = 'users_phone_active_uq';

const PHONE_FIELD = 'phone';

/** Кто уже занял номер (`details.reason` ошибки `OPERATOR_PHONE_TAKEN`). */
export enum PhoneTakenReason {
  /** Оператор в архиве: его можно вернуть (`restore_archived`). */
  ArchivedOperator = 'archived_operator',
  /** Работающий или приглашённый оператор. */
  Operator = 'operator',
  /** Оператор регионов, которых сотрудник не видит: имя не раскрывается. */
  OtherRegion = 'other_region',
  /** Сотрудник офиса. */
  Staff = 'staff',
}

function takenReason(
  { user, regionIds }: OperatorRecord,
  scope: RegionScope,
): PhoneTakenReason {
  if (user.role !== UserRole.Operator) {
    return PhoneTakenReason.Staff;
  }
  if (!scope.allRegions && !regionIds.some((id) => scope.includes(id))) {
    return PhoneTakenReason.OtherRegion;
  }
  return user.status === UserStatus.Disabled
    ? PhoneTakenReason.ArchivedOperator
    : PhoneTakenReason.Operator;
}

function phoneTaken(
  record: OperatorRecord,
  scope: RegionScope,
): DomainException {
  const reason = takenReason(record, scope);
  const named =
    reason === PhoneTakenReason.ArchivedOperator ||
    reason === PhoneTakenReason.Operator;
  return new DomainException(ErrorCode.OPERATOR_PHONE_TAKEN, {
    field: PHONE_FIELD,
    reason,
    ...(named
      ? { operator: { id: record.user.id, full_name: record.user.fullName } }
      : {}),
  });
}

/** Один номер — один человек: чей номер занят и что с этим делать офису. */
@Injectable()
export class OperatorPhoneService {
  constructor(private readonly repository: OperatorsRepository) {}

  /** 409 `OPERATOR_PHONE_TAKEN` с причиной, если номер уже у другого. */
  async assertFree(
    phone: string,
    scope: RegionScope,
    exceptUserId?: string,
  ): Promise<void> {
    const holder = await this.repository.findByPhone(phone, exceptUserId);
    if (holder !== undefined) {
      throw phoneTaken(holder, scope);
    }
  }

  /** Id оператора из архива с этим номером; номер у кого-то другого — 409, свободен — `null`. */
  async archivedHolder(
    phone: string,
    scope: RegionScope,
  ): Promise<string | null> {
    const holder = await this.repository.findByPhone(phone);
    if (holder === undefined) {
      return null;
    }
    if (takenReason(holder, scope) !== PhoneTakenReason.ArchivedOperator) {
      throw phoneTaken(holder, scope);
    }
    return holder.user.id;
  }

  /** Гонка: номер заняли между проверкой и записью — тот же 409, остальное как есть. */
  raceError(error: unknown): unknown {
    return uniqueViolationConstraint(error) === PHONE_UNIQUE_INDEX
      ? new DomainException(
          ErrorCode.OPERATOR_PHONE_TAKEN,
          { field: PHONE_FIELD },
          { cause: error },
        )
      : error;
  }
}
