import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { SuperadminContactService } from '../auth/superadmin-contact.service';
import { AppOperatorsRepository } from './app-operators.repository';
import type { OperatorContact } from './dto/app-errors.dto';

/**
 * Контакт для экрана «Доступ отключён» (403 `OPERATOR_REVOKED`, контракт app-auth.md):
 * активный менеджер региона оператора, если его нет — суперадмин (параметры системы).
 */
@Injectable()
export class OperatorContactService {
  constructor(
    private readonly operators: AppOperatorsRepository,
    private readonly superadmin: SuperadminContactService,
  ) {}

  async contactFor(operatorId: string): Promise<OperatorContact> {
    const regionId = await this.operators.findRegionId(operatorId);
    const manager =
      regionId === undefined
        ? undefined
        : await this.operators.findRegionManager(regionId);
    if (manager) {
      return { name: manager.fullName, phone: manager.phone };
    }
    const { name, phone } = await this.superadmin.getContact();
    return { name, phone };
  }

  /** 403 `OPERATOR_REVOKED` с контактом, к кому обратиться. */
  async revokedError(operatorId: string): Promise<DomainException> {
    return new DomainException(ErrorCode.OPERATOR_REVOKED, {
      contact: await this.contactFor(operatorId),
    });
  }
}
