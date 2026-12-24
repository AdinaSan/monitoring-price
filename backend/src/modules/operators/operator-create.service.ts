import { Injectable } from '@nestjs/common';
import { AccessEventType, UserStatus } from '../../common/enums';
import type { ActorContext } from '../../common/http/actor-context';
import { AccessJournalService } from '../access-journal/access-journal.service';
import type { RegionScope } from '../access/region-scope';
import { AuditAction } from '../audit/audit.enums';
import {
  type IssuedInvitation,
  InvitationsService,
} from '../invitations/invitations.service';
import {
  regionsOfReturned,
  resolveOperatorRegions,
} from './domain/operator-regions';
import type { OperatorWithInvitation } from './dto/operator.dto';
import type { CreateOperatorRequest } from './dto/operator-requests.dto';
import { assertOperatorStatus, OperatorChanges } from './operator-changes';
import { OperatorPhoneService } from './operator-phone.service';
import { OperatorUnlinkService } from './operator-unlink.service';
import { OperatorUpdateService } from './operator-update.service';
import { OperatorsRepository } from './operators.repository';
import { OperatorsService } from './operators.service';

/**
 * Добавление оператора: новый — с приглашением; номер у оператора из архива — его возврат
 * (`restore_archived`), чтобы история и статистика остались у того же человека, а не у двойника.
 */
@Injectable()
export class OperatorCreateService {
  constructor(
    private readonly repository: OperatorsRepository,
    private readonly operators: OperatorsService,
    private readonly phones: OperatorPhoneService,
    private readonly changes: OperatorChanges,
    private readonly updates: OperatorUpdateService,
    private readonly access: OperatorUnlinkService,
    private readonly invitations: InvitationsService,
    private readonly journal: AccessJournalService,
  ) {}

  async create(
    request: CreateOperatorRequest,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    const active = await this.operators.activeRegionIds();
    const regionIds = resolveOperatorRegions({
      requested: request.region_ids,
      allRegions: request.all_regions,
      current: [],
      active,
      scope,
    });
    if (request.restore_archived) {
      const archivedId = await this.phones.archivedHolder(request.phone, scope);
      if (archivedId !== null) {
        return this.returnArchived(
          archivedId,
          request,
          regionIds,
          active,
          scope,
          actor,
        );
      }
    } else {
      await this.phones.assertFree(request.phone, scope);
    }
    return this.insert(request, regionIds, scope, actor);
  }

  /** Оператор из архива с именем и регионами из формы и новой ссылкой — одной транзакцией. */
  private async returnArchived(
    id: string,
    request: CreateOperatorRequest,
    requested: readonly string[],
    active: readonly string[],
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    const issued = await this.changes.locked(id, scope, async (record, tx) => {
      assertOperatorStatus(record, UserStatus.Disabled);
      const regions = regionsOfReturned({
        requested,
        allRegions: request.all_regions,
        current: record.regionIds,
        currentAllRegions: record.user.allRegions,
        active,
        scope,
      });
      await this.updates.apply(
        record,
        {
          full_name: request.full_name,
          phone: request.phone,
          all_regions: regions.allRegions,
          region_ids: regions.regionIds,
        },
        actor,
        tx,
      );
      return this.access.restoreIn(
        { ...record, regionIds: regions.regionIds },
        actor,
        tx,
      );
    });
    return this.changes.withInvitation(id, scope, issued);
  }

  private async insert(
    request: CreateOperatorRequest,
    regionIds: readonly string[],
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    let created: { id: string; issued: IssuedInvitation };
    try {
      created = await this.repository.transaction(async (tx) => {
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
        await this.changes.recordAudit(
          actor,
          user.id,
          AuditAction.Create,
          {
            role: user.role,
            full_name: request.full_name,
            phone: request.phone,
            region_ids: regionIds,
            all_regions: request.all_regions,
            invitation_id: issued.invitation.id,
          },
          tx,
        );
        return { id: user.id, issued };
      });
    } catch (error: unknown) {
      throw this.phones.raceError(error);
    }
    return this.changes.withInvitation(created.id, scope, created.issued);
  }
}
