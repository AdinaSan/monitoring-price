import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { AccessEventType } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import type { DbExecutor } from '../../database/database.types';
import { AccessJournalService } from '../access-journal/access-journal.service';
import type {
  AccessEvent,
  AccessEventsQuery,
} from '../access-journal/dto/access-event.dto';
import type { RegionScope } from '../access/region-scope';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { InvitationsService } from '../invitations/invitations.service';
import { RegionsService } from '../regions/regions.service';
import type { OperatorListItem } from './dto/operator-activity.dto';
import type { Operator, OperatorWithInvitation } from './dto/operator.dto';
import type {
  CreateOperatorRequest,
  ListOperatorsQuery,
} from './dto/operator-requests.dto';
import { OperatorActivityService } from './operator-activity.service';
import { toIssuedInvitationView, toOperator } from './operators.mapper';
import {
  type OperatorRecord,
  OperatorsRepository,
} from './operators.repository';

/** Уникальный индекс телефона среди неархивных пользователей (схема users). */
const PHONE_UNIQUE_INDEX = 'users_phone_active_uq';

/**
 * Операторы в админке (BE-1.11, BE-1.13): список, карточка, создание с приглашением, журнал доступа.
 * Доступ (перевыпуск, отзыв, отвязка, восстановление) — OperatorAccessService.
 * Менеджер видит и меняет только операторов своих регионов (RegionScope).
 */
@Injectable()
export class OperatorsService {
  constructor(
    private readonly repository: OperatorsRepository,
    private readonly invitations: InvitationsService,
    private readonly journal: AccessJournalService,
    private readonly regions: RegionsService,
    private readonly audit: AuditService,
    private readonly activity: OperatorActivityService,
    private readonly clock: Clock,
  ) {}

  /** Страница операторов с колонками «Статус», «Маркетов за волну», «Доля предупреждений» (BE-5.13). */
  async list(
    query: ListOperatorsQuery,
    scope: RegionScope,
  ): Promise<Paginated<OperatorListItem>> {
    const { rows, total } = await this.repository.list({
      statuses: query.status,
      access: query.access,
      regionId: query.region_id,
      search: query.q,
      scope,
      now: this.clock.now(),
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    const [operators, activity] = await Promise.all([
      this.present(rows),
      this.activity.forOperators(
        rows.map((row) => row.user.id),
        scope,
      ),
    ]);
    return {
      items: operators.flatMap((operator) => {
        const own = activity.get(operator.id);
        return own === undefined ? [] : [{ ...operator, activity: own }];
      }),
      meta: toPaginationMeta(query, total),
    };
  }

  async get(id: string, scope: RegionScope): Promise<Operator> {
    const [operator] = await this.present([await this.require(id, scope)]);
    if (!operator) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return operator;
  }

  async create(
    request: CreateOperatorRequest,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    await this.regions.getVisible(request.region_id, scope);
    if (await this.repository.isPhoneTaken(request.phone)) {
      throw new DomainException(ErrorCode.OPERATOR_PHONE_TAKEN, {
        field: 'phone',
      });
    }
    const { operatorId, issued } = await this.insertWithInvitation(
      request,
      actor,
    );
    return {
      operator: await this.get(operatorId, scope),
      invitation: toIssuedInvitationView(issued),
    };
  }

  async accessEvents(
    id: string,
    query: AccessEventsQuery,
    scope: RegionScope,
  ): Promise<Paginated<AccessEvent>> {
    await this.require(id, scope);
    return this.journal.list(id, query);
  }

  /** Оператор в зоне видимости: 404 — нет такого оператора, 403 — чужой регион. */
  async require(
    id: string,
    scope: RegionScope,
    executor?: DbExecutor,
    forUpdate = false,
  ): Promise<OperatorRecord> {
    const record = await this.repository.find(id, executor, forUpdate);
    if (!record) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    scope.assertRegion(record.regionId);
    return record;
  }

  async present(records: readonly OperatorRecord[]): Promise<Operator[]> {
    const [regionList, latest] = await Promise.all([
      this.regions.findExisting([
        ...new Set(records.map((record) => record.regionId)),
      ]),
      this.invitations.latestByUser(records.map((record) => record.user.id)),
    ]);
    const regionById = new Map(regionList.map((region) => [region.id, region]));
    const now = this.clock.now();
    return records.flatMap(({ user, regionId }) => {
      const region = regionById.get(regionId);
      return region === undefined
        ? []
        : [toOperator(user, region, latest.get(user.id), now)];
    });
  }

  private async insertWithInvitation(
    request: CreateOperatorRequest,
    actor: ActorContext,
  ) {
    try {
      return await this.repository.transaction(async (tx) => {
        const user = await this.repository.insert(
          {
            fullName: request.full_name,
            phone: request.phone,
            actorId: actor.actorId,
          },
          request.region_id,
          tx,
        );
        const issued = await this.invitations.issue(
          { userId: user.id, phone: request.phone, actorId: actor.actorId },
          tx,
        );
        await this.journal.record(
          {
            event: AccessEventType.InviteCreated,
            userId: user.id,
            invitationId: issued.invitation.id,
            actorId: actor.actorId,
          },
          tx,
        );
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Users,
            entityId: user.id,
            action: AuditAction.Create,
            diff: {
              role: user.role,
              full_name: request.full_name,
              phone: request.phone,
              region_id: request.region_id,
              invitation_id: issued.invitation.id,
            },
          },
          tx,
        );
        return { operatorId: user.id, issued };
      });
    } catch (error: unknown) {
      if (uniqueViolationConstraint(error) === PHONE_UNIQUE_INDEX) {
        throw new DomainException(
          ErrorCode.OPERATOR_PHONE_TAKEN,
          { field: 'phone' },
          { cause: error },
        );
      }
      throw error;
    }
  }
}
