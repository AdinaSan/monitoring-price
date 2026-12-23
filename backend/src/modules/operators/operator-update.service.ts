import { Injectable } from '@nestjs/common';
import { AccessEventType } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { uniqueViolationConstraint } from '../../database/pg-errors';
import { AccessJournalService } from '../access-journal/access-journal.service';
import type { RegionScope } from '../access/region-scope';
import { diffFields } from '../audit/audit-diff';
import { AuditAction } from '../audit/audit.enums';
import { InvitationsService } from '../invitations/invitations.service';
import { resolveOperatorRegions } from './domain/operator-regions';
import type { Operator } from './dto/operator.dto';
import type { UpdateOperatorRequest } from './dto/operator-requests.dto';
import { OperatorChanges } from './operator-changes';
import { OperatorRegionTasksRepository } from './operator-region-tasks.repository';
import {
  type OperatorRecord,
  OperatorsRepository,
} from './operators.repository';
import { OperatorsService, PHONE_UNIQUE_INDEX } from './operators.service';

/** Что меняет офис в карточке оператора (и что пишется в аудит). */
interface OperatorState extends Record<string, unknown> {
  full_name: string;
  phone: string;
  all_regions: boolean;
  region_ids: string[];
}

const AUDITED_FIELDS = [
  'full_name',
  'phone',
  'all_regions',
  'region_ids',
] as const;

const stateOf = ({ user, regionIds }: OperatorRecord): OperatorState => ({
  full_name: user.fullName,
  phone: user.phone ?? '',
  all_regions: user.allRegions,
  region_ids: regionIds,
});

/**
 * Изменение оператора: ФИО, телефон, регионы. Убранный регион снимает закрепления и не начатые
 * задания в нём; начатые маркеты оператор доделывает. Всё в одной транзакции под блокировкой строки.
 */
@Injectable()
export class OperatorUpdateService {
  constructor(
    private readonly repository: OperatorsRepository,
    private readonly operators: OperatorsService,
    private readonly changes: OperatorChanges,
    private readonly regionTasks: OperatorRegionTasksRepository,
    private readonly invitations: InvitationsService,
    private readonly journal: AccessJournalService,
    private readonly clock: Clock,
  ) {}

  async update(
    id: string,
    request: UpdateOperatorRequest,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<Operator> {
    if (request.phone !== undefined) {
      await this.operators.require(id, scope);
      await this.operators.assertPhoneFree(request.phone, id);
    }
    const active = await this.operators.activeRegionIds();
    try {
      await this.changes.locked(id, scope, (record, tx) =>
        this.apply(
          record,
          this.nextState(stateOf(record), request, active, scope),
          actor,
          tx,
        ),
      );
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
    return this.operators.get(id, scope);
  }

  private async apply(
    record: OperatorRecord,
    after: OperatorState,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<void> {
    const before = stateOf(record);
    const diff = diffFields(before, after, AUDITED_FIELDS);
    if (Object.keys(diff).length === 0) {
      return;
    }
    const operatorId = record.user.id;
    await this.repository.update(
      operatorId,
      {
        fullName: after.full_name,
        phone: after.phone,
        allRegions: after.all_regions,
        updatedBy: actor.actorId,
      },
      tx,
    );
    if (diff.phone !== undefined) {
      await this.invitations.changePhone(
        operatorId,
        after.phone,
        actor.actorId,
        tx,
      );
    }
    const unassigned = await this.applyRegions(
      operatorId,
      before.region_ids,
      after.region_ids,
      actor.actorId,
      tx,
    );
    if (diff.region_ids !== undefined || diff.all_regions !== undefined) {
      await this.journal.record(
        {
          event: AccessEventType.RoleChanged,
          userId: operatorId,
          actorId: actor.actorId,
          details: {
            region_ids: after.region_ids,
            all_regions: after.all_regions,
          },
        },
        tx,
      );
    }
    await this.changes.recordAudit(
      actor,
      operatorId,
      AuditAction.Update,
      {
        ...diff,
        unassigned_stores: unassigned.stores,
        unassigned_tasks: unassigned.tasks,
      },
      tx,
    );
  }

  private nextState(
    before: OperatorState,
    request: UpdateOperatorRequest,
    active: readonly string[],
    scope: RegionScope,
  ): OperatorState {
    const allRegions = request.all_regions ?? before.all_regions;
    const regionsTouched =
      request.region_ids !== undefined || request.all_regions !== undefined;
    return {
      full_name: request.full_name ?? before.full_name,
      phone: request.phone ?? before.phone,
      all_regions: allRegions,
      region_ids: regionsTouched
        ? resolveOperatorRegions({
            requested: request.region_ids ?? before.region_ids,
            allRegions,
            current: before.region_ids,
            active,
            scope,
          })
        : before.region_ids,
    };
  }

  private async applyRegions(
    operatorId: string,
    before: readonly string[],
    after: readonly string[],
    actorId: string,
    tx: DbExecutor,
  ) {
    const added = after.filter((id) => !before.includes(id));
    const removed = before.filter((id) => !after.includes(id));
    await this.repository.addRegions(operatorId, added, actorId, tx);
    await this.repository.removeRegions(operatorId, removed, tx);
    return this.regionTasks.unassign(
      operatorId,
      removed,
      this.clock.now(),
      actorId,
      tx,
    );
  }
}
