import { Injectable } from '@nestjs/common';
import type { UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import type { RegionScope } from '../access/region-scope';
import { type AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import {
  type IssuedInvitation,
  InvitationsService,
} from '../invitations/invitations.service';
import type { OperatorWithInvitation } from './dto/operator.dto';
import { toIssuedInvitationView } from './operators.mapper';
import {
  type OperatorRecord,
  OperatorsRepository,
} from './operators.repository';
import { OperatorsService } from './operators.service';

/** 409 `OPERATOR_STATE_CONFLICT`: действие недоступно в текущем статусе оператора. */
export function assertOperatorStatus(
  record: OperatorRecord,
  allowed: UserStatus,
): void {
  if (record.user.status !== allowed) {
    throw new DomainException(ErrorCode.OPERATOR_STATE_CONFLICT, {
      status: record.user.status,
      allowed: [allowed],
    });
  }
}

/**
 * Общие шаги изменений доступа оператора: транзакция с блокировкой строки оператора
 * (параллельные действия офиса — по очереди), выдача ссылки, аудит, ответ с новой ссылкой.
 */
@Injectable()
export class OperatorChanges {
  constructor(
    private readonly repository: OperatorsRepository,
    private readonly operators: OperatorsService,
    private readonly invitations: InvitationsService,
    private readonly audit: AuditService,
  ) {}

  /** Транзакция: оператор в зоне видимости (404/403), строка заблокирована до конца. */
  locked<T>(
    id: string,
    scope: RegionScope,
    work: (record: OperatorRecord, tx: DbExecutor) => Promise<T>,
  ): Promise<T> {
    return this.repository.transaction(async (tx) =>
      work(await this.operators.require(id, scope, tx, true), tx),
    );
  }

  /** Новая ссылка на текущий номер оператора; прежнюю вызывающий гасит сам. */
  issue(
    record: OperatorRecord,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<IssuedInvitation> {
    return this.invitations.issue(
      {
        userId: record.user.id,
        phone: record.user.phone ?? '',
        actorId: actor.actorId,
      },
      tx,
    );
  }

  recordAudit(
    actor: ActorContext,
    operatorId: string,
    action: AuditAction,
    diff: Record<string, unknown>,
    tx: DbExecutor,
  ): Promise<void> {
    return this.audit.record(
      { actor, entity: AuditEntity.Users, entityId: operatorId, action, diff },
      tx,
    );
  }

  /** Ответ «оператор + только что выданная ссылка» (после коммита). */
  async withInvitation(
    id: string,
    scope: RegionScope,
    issued: IssuedInvitation,
  ): Promise<OperatorWithInvitation> {
    return {
      operator: await this.operators.get(id, scope),
      invitation: toIssuedInvitationView(issued),
    };
  }
}
