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
import { FOREIGN_REGION_REASON, RegionScope } from '../access/region-scope';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { InvitationsService } from '../invitations/invitations.service';
import { RegionsService } from '../regions/regions.service';
import { resolveOperatorRegions } from './domain/operator-regions';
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
export const PHONE_UNIQUE_INDEX = 'users_phone_active_uq';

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
    const regionIds = resolveOperatorRegions({
      requested: request.region_ids,
      allRegions: request.all_regions,
      current: [],
      active: await this.activeRegionIds(),
      scope,
    });
    await this.assertPhoneFree(request.phone);
    const { operatorId, issued } = await this.insertWithInvitation(
      request,
      regionIds,
      actor,
    );
    return {
      operator: await this.get(operatorId, scope),
      invitation: toIssuedInvitationView(issued),
    };
  }

  async activeRegionIds(): Promise<string[]> {
    const regions = await this.regions.listVisible(RegionScope.all());
    return regions.map((region) => region.id);
  }

  /** 409 `OPERATOR_PHONE_TAKEN`: номер уже у другого неархивного пользователя. */
  async assertPhoneFree(phone: string, exceptUserId?: string): Promise<void> {
    if (await this.repository.isPhoneTaken(phone, exceptUserId)) {
      throw new DomainException(ErrorCode.OPERATOR_PHONE_TAKEN, {
        field: 'phone',
      });
    }
  }

  async accessEvents(
    id: string,
    query: AccessEventsQuery,
    scope: RegionScope,
  ): Promise<Paginated<AccessEvent>> {
    await this.require(id, scope);
    return this.journal.list(id, query);
  }

  /** Оператор в зоне видимости: 404 — нет такого оператора, 403 — ни одного общего региона. */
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
    if (!record.regionIds.some((regionId) => scope.includes(regionId))) {
      this.assertForeign(record, scope);
    }
    return record;
  }

  async present(records: readonly OperatorRecord[]): Promise<Operator[]> {
    const [regionList, latest] = await Promise.all([
      this.regions.findExisting([
        ...new Set(records.flatMap((record) => record.regionIds)),
      ]),
      this.invitations.latestByUser(records.map((record) => record.user.id)),
    ]);
    const now = this.clock.now();
    return records.map(({ user, regionIds }) =>
      toOperator(
        user,
        // Порядок — как в справочнике регионов, архивные не показываем.
        regionList.filter((region) => regionIds.includes(region.id)),
        latest.get(user.id),
        now,
      ),
    );
  }

  /** Оператор без регионов (все в архиве) виден только тому, кто видит все регионы. */
  private assertForeign(record: OperatorRecord, scope: RegionScope): void {
    if (scope.allRegions) return;
    const [regionId] = record.regionIds;
    if (regionId === undefined) {
      throw new DomainException(ErrorCode.FORBIDDEN, {
        reason: FOREIGN_REGION_REASON,
      });
    }
    scope.assertRegion(regionId);
  }

  private async insertWithInvitation(
    request: CreateOperatorRequest,
    regionIds: readonly string[],
    actor: ActorContext,
  ) {
    try {
      return await this.repository.transaction(async (tx) => {
        const user = await this.repository.insert(
          {
            fullName: request.full_name,
            phone: request.phone,
            allRegions: request.all_regions,
            actorId: actor.actorId,
          },
          regionIds,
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
              region_ids: regionIds,
              all_regions: request.all_regions,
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
