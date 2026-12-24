import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { AccessJournalService } from '../access-journal/access-journal.service';
import type {
  AccessEvent,
  AccessEventsQuery,
} from '../access-journal/dto/access-event.dto';
import { FOREIGN_REGION_REASON, RegionScope } from '../access/region-scope';
import { InvitationsService } from '../invitations/invitations.service';
import { RegionsService } from '../regions/regions.service';
import type { OperatorListItem } from './dto/operator-activity.dto';
import type { Operator } from './dto/operator.dto';
import type { ListOperatorsQuery } from './dto/operator-requests.dto';
import { OperatorActivityService } from './operator-activity.service';
import { toOperator } from './operators.mapper';
import {
  type OperatorRecord,
  OperatorsRepository,
} from './operators.repository';

/**
 * Операторы в админке (BE-1.11, BE-1.13): список, карточка, журнал доступа. Создание —
 * OperatorCreateService, доступ — OperatorAccessService и OperatorUnlinkService.
 * Менеджер видит и меняет только операторов своих регионов (RegionScope).
 */
@Injectable()
export class OperatorsService {
  constructor(
    private readonly repository: OperatorsRepository,
    private readonly invitations: InvitationsService,
    private readonly journal: AccessJournalService,
    private readonly regions: RegionsService,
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

  async activeRegionIds(): Promise<string[]> {
    const regions = await this.regions.listVisible(RegionScope.all());
    return regions.map((region) => region.id);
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
}
