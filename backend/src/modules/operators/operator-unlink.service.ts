import { Injectable } from '@nestjs/common';
import {
  AccessEventType,
  LockReleaseReason,
  UserStatus,
} from '../../common/enums';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import { DomainEventType } from '../../common/events/domain-events';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { AccessJournalService } from '../access-journal/access-journal.service';
import type { RegionScope } from '../access/region-scope';
import { AppSessionsService } from '../app-auth/app-sessions.service';
import { AuditAction } from '../audit/audit.enums';
import { InvitationsService } from '../invitations/invitations.service';
import type { Operator, OperatorWithInvitation } from './dto/operator.dto';
import { assertOperatorStatus, OperatorChanges } from './operator-changes';
import {
  OperatorTaskLocksRepository,
  type ReleasedLock,
} from './operator-task-locks.repository';
import { OperatorsRepository } from './operators.repository';
import { OperatorsService } from './operators.service';

/**
 * Отвязка и восстановление оператора (BE-1.14, BE-1.13; ТЗ §11 «Доступ отключён офисом»).
 * Каждое действие — одна транзакция с блокировкой строки оператора, журналом доступа и аудитом.
 */
@Injectable()
export class OperatorUnlinkService {
  constructor(
    private readonly changes: OperatorChanges,
    private readonly repository: OperatorsRepository,
    private readonly operators: OperatorsService,
    private readonly invitations: InvitationsService,
    private readonly appSessions: AppSessionsService,
    private readonly locks: OperatorTaskLocksRepository,
    private readonly journal: AccessJournalService,
    private readonly events: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  /**
   * Отвязать: статус `disabled`, бот и Mini App закрыты сразу (сессии погашены), действующая
   * ссылка погашена, активный маркет освобождён; данные сохраняются. Повтор — без изменений.
   * После коммита — событие `task.released` (`operator_disabled`) для SSE офиса и операторов.
   */
  async revoke(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<Operator> {
    const at = this.clock.now();
    const released = await this.changes.locked(
      id,
      scope,
      async (record, tx) => {
        if (record.user.status === UserStatus.Disabled) {
          return null;
        }
        await this.repository.update(
          id,
          { status: UserStatus.Disabled, updatedBy: actor.actorId },
          tx,
        );
        const retired = await this.invitations.retireActive(
          id,
          actor.actorId,
          tx,
        );
        const sessions = await this.appSessions.revokeAllForUser(
          id,
          actor.actorId,
          tx,
        );
        const lock = await this.locks.releaseActive(id, at, actor.actorId, tx);
        // TODO(BE-4): сообщение оператору в бот об отключении — с модулем уведомлений S4.
        const details = {
          sessions_revoked: sessions,
          invitations_revoked: retired.map((row) => row.id),
          released_task_id: lock?.taskId ?? null,
        };
        await this.journal.record(
          {
            event: AccessEventType.AccessDisabled,
            userId: id,
            actorId: actor.actorId,
            telegramId: record.user.telegramId,
            details,
          },
          tx,
        );
        await this.changes.recordAudit(
          actor,
          id,
          AuditAction.Disable,
          {
            status: { old: record.user.status, new: UserStatus.Disabled },
            ...details,
          },
          tx,
        );
        return lock;
      },
    );
    if (released !== null) {
      await this.publishReleased(id, released, at);
    }
    return this.operators.get(id, scope);
  }

  private publishReleased(
    operatorId: string,
    lock: ReleasedLock,
    at: Date,
  ): Promise<void> {
    return this.events.publish({
      type: DomainEventType.TaskReleased,
      taskId: lock.taskId,
      waveId: lock.waveId,
      regionId: lock.regionId,
      operatorId,
      reason: LockReleaseReason.OperatorDisabled,
      occurredAt: at.toISOString(),
    });
  }

  /**
   * Вернуть доступ отвязанному оператору: статус `invited`, привязка к Telegram снята,
   * выдаётся новая ссылка — оператор входит через бота заново (номер сверяется снова).
   */
  async restore(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    const issued = await this.changes.locked(id, scope, async (record, tx) => {
      assertOperatorStatus(record, UserStatus.Disabled);
      await this.repository.update(
        id,
        {
          status: UserStatus.Invited,
          telegramId: null,
          updatedBy: actor.actorId,
        },
        tx,
      );
      const next = await this.changes.issue(record, actor, tx);
      const entry = {
        userId: id,
        invitationId: next.invitation.id,
        actorId: actor.actorId,
      };
      await this.journal.record(
        {
          ...entry,
          event: AccessEventType.AccessRestored,
          telegramId: record.user.telegramId,
        },
        tx,
      );
      await this.journal.record(
        { ...entry, event: AccessEventType.InviteCreated },
        tx,
      );
      await this.changes.recordAudit(
        actor,
        id,
        AuditAction.Enable,
        {
          status: { old: UserStatus.Disabled, new: UserStatus.Invited },
          telegram_id: { old: record.user.telegramId, new: null },
          invitation_id: next.invitation.id,
        },
        tx,
      );
      return next;
    });
    return this.changes.withInvitation(id, scope, issued);
  }
}
