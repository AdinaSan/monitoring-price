import { Injectable } from '@nestjs/common';
import { AccessEventType, UserStatus } from '../../common/enums';
import type { ActorContext } from '../../common/http/actor-context';
import { AccessJournalService } from '../access-journal/access-journal.service';
import type { RegionScope } from '../access/region-scope';
import { AuditAction } from '../audit/audit.enums';
import { InvitationsService } from '../invitations/invitations.service';
import type { Operator, OperatorWithInvitation } from './dto/operator.dto';
import { assertOperatorStatus, OperatorChanges } from './operator-changes';
import { OperatorsService } from './operators.service';

/**
 * Ссылки-приглашения оператора (BE-1.11, BE-1.13): перевыпуск и отзыв.
 * Отвязка и восстановление — OperatorUnlinkService. Журнал доступа и аудит — в той же транзакции.
 */
@Injectable()
export class OperatorAccessService {
  constructor(
    private readonly changes: OperatorChanges,
    private readonly operators: OperatorsService,
    private readonly invitations: InvitationsService,
    private readonly journal: AccessJournalService,
  ) {}

  /** Новая ссылка вместо прежней (прежняя гаснет). Только для `invited`. */
  async reissue(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    const issued = await this.changes.locked(id, scope, async (record, tx) => {
      assertOperatorStatus(record, UserStatus.Invited);
      const retired = await this.invitations.retireActive(
        id,
        actor.actorId,
        tx,
      );
      const previous = retired.map((row) => row.id);
      const next = await this.changes.issue(record, actor, tx);
      await this.journal.record(
        {
          event: AccessEventType.InviteReissued,
          userId: id,
          invitationId: next.invitation.id,
          actorId: actor.actorId,
          details: { previous_invitation_ids: previous },
        },
        tx,
      );
      await this.changes.recordAudit(
        actor,
        id,
        AuditAction.Invite,
        {
          invitation_id: next.invitation.id,
          previous_invitation_ids: previous,
        },
        tx,
      );
      return next;
    });
    return this.changes.withInvitation(id, scope, issued);
  }

  /** Отозвать действующую ссылку (без новой). Нет действующей — ничего не меняется. */
  async revokeInvitation(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<Operator> {
    await this.changes.locked(id, scope, async (_record, tx) => {
      const retired = await this.invitations.retireActive(
        id,
        actor.actorId,
        tx,
      );
      for (const invitation of retired) {
        await this.journal.record(
          {
            event: AccessEventType.InviteRevoked,
            userId: id,
            invitationId: invitation.id,
            actorId: actor.actorId,
          },
          tx,
        );
      }
      if (retired.length > 0) {
        await this.changes.recordAudit(
          actor,
          id,
          AuditAction.InviteRevoke,
          { invitation_ids: retired.map((row) => row.id) },
          tx,
        );
      }
    });
    return this.operators.get(id, scope);
  }
}
