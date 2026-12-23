import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import type { RegionScope } from '../access/region-scope';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import type {
  ListAssignmentsQuery,
  StoreAssignment,
  StoreAssignmentChange,
} from './dto/assignment.dto';
import { AssignmentNotifier } from './assignment-notifier';
import {
  type AssignmentRow,
  AssignmentsRepository,
} from './assignments.repository';
import { assertEligibleOperator } from './operator-eligibility';

function toStoreAssignment(row: AssignmentRow): StoreAssignment {
  return {
    id: row.assignment.id,
    store: {
      id: row.store.id,
      name: row.store.name,
      chain: { id: row.chain.id, name: row.chain.name, kind: row.chain.kind },
    },
    region: {
      id: row.region.id,
      name_ru: row.region.nameRu,
      name_uz: row.region.nameUz,
      name_en: row.region.nameEn,
    },
    operator: {
      id: row.operator.id,
      full_name: row.operator.fullName,
      status: row.operator.status,
    },
    created_at: row.assignment.createdAt.toISOString(),
  };
}

/**
 * Постоянные закрепления «маркет → оператор» (BE-2.09, Q-06, Q-30): применяются к каждой
 * новой волне при генерации. Один действующий оператор на маркет; смена — архив старого
 * закрепления и новое (история остаётся). Менеджер — только маркеты своих регионов.
 */
@Injectable()
export class StoreAssignmentsService {
  constructor(
    private readonly repository: AssignmentsRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    private readonly notifier: AssignmentNotifier,
  ) {}

  async list(
    query: ListAssignmentsQuery,
    scope: RegionScope,
  ): Promise<Paginated<StoreAssignment>> {
    const { rows, total } = await this.repository.list({
      regionId: query.region_id,
      operatorId: query.operator_id,
      chainId: query.chain_id,
      scope,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return {
      items: rows.map(toStoreAssignment),
      meta: toPaginationMeta(query, total),
    };
  }

  async put(
    storeId: string,
    operatorId: string,
    applyToActiveWaves: boolean,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<StoreAssignmentChange> {
    const operator = await this.repository.operator(operatorId);
    const applied = await this.repository.transaction(async (tx) => {
      const regionId = await this.lockStore(tx, storeId, scope);
      assertEligibleOperator(operator, regionId);
      const current = await this.repository.findActive(storeId, tx);
      if (current?.operator.id === operatorId) {
        return applyToActiveWaves
          ? this.repository.applyToActiveWaves(tx, storeId, operatorId)
          : [];
      }
      const archived = await this.repository.archiveActive(
        tx,
        storeId,
        this.clock.now(),
        actor.actorId,
      );
      const assignmentId = await this.repository.insert(
        tx,
        storeId,
        operatorId,
        actor.actorId,
      );
      const tasks = applyToActiveWaves
        ? await this.repository.applyToActiveWaves(tx, storeId, operatorId)
        : [];
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.StoreAssignments,
          entityId: assignmentId,
          action: AuditAction.Assign,
          diff: {
            store_id: storeId,
            operator_id: {
              old: archived[0]?.operatorId ?? null,
              new: operatorId,
            },
            applied_to_tasks: tasks.length,
          },
        },
        tx,
      );
      return tasks;
    });
    await this.notifier.assigned(operatorId, applied);
    const assignment = await this.repository.findActive(storeId);
    return {
      assignment:
        assignment === undefined ? null : toStoreAssignment(assignment),
      applied_to_tasks: applied.length,
    };
  }

  async remove(
    storeId: string,
    applyToActiveWaves: boolean,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<StoreAssignmentChange> {
    const applied = await this.repository.transaction(async (tx) => {
      await this.lockStore(tx, storeId, scope);
      const archived = await this.repository.archiveActive(
        tx,
        storeId,
        this.clock.now(),
        actor.actorId,
      );
      const [previous] = archived;
      if (previous === undefined) {
        return [];
      }
      const tasks = applyToActiveWaves
        ? await this.repository.applyToActiveWaves(tx, storeId, null)
        : [];
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.StoreAssignments,
          entityId: previous.id,
          action: AuditAction.Unassign,
          diff: {
            store_id: storeId,
            operator_id: { old: previous.operatorId, new: null },
            applied_to_tasks: tasks.length,
          },
        },
        tx,
      );
      return tasks;
    });
    return { assignment: null, applied_to_tasks: applied.length };
  }

  /** Маркет в зоне видимости: 404 — нет или в архиве, 403 — чужой регион. Возвращает регион. */
  private async lockStore(
    tx: DbExecutor,
    storeId: string,
    scope: RegionScope,
  ): Promise<string> {
    const store = await this.repository.lockStore(tx, storeId);
    if (store === undefined || store.archivedAt !== null) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    scope.assertRegion(store.regionId);
    return store.regionId;
  }
}
