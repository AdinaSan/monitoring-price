import { Injectable } from '@nestjs/common';
import {
  AccessEventType,
  BotOutboxType,
  LockReleaseReason,
  UserStatus,
} from '../../common/enums';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
} from '../../common/events/domain-events';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import { Clock } from '../../common/time/clock';
import { AccessJournalService } from '../access-journal/access-journal.service';
import type { RegionScope } from '../access/region-scope';
import { AppSessionsService } from '../app-auth/app-sessions.service';
import { AuditAction } from '../audit/audit.enums';
import { BotOutboxRepository } from '../bot-outbox/bot-outbox.repository';
import {
  type IssuedInvitation,
  InvitationsService,
} from '../invitations/invitations.service';
import type { Operator, OperatorWithInvitation } from './dto/operator.dto';
import { assertOperatorStatus, OperatorChanges } from './operator-changes';
import {
  OperatorTaskLocksRepository,
  type ReleasedLock,
} from './operator-task-locks.repository';
import {
  type OperatorRecord,
  OperatorsRepository,
} from './operators.repository';
import {
  type ChangedTask,
  OperatorWaveTasksRepository,
} from './operator-wave-tasks.repository';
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
    private readonly waveTasks: OperatorWaveTasksRepository,
    private readonly journal: AccessJournalService,
    private readonly events: DomainEventBus,
    private readonly outbox: BotOutboxRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * В архив: статус `disabled`, бот и Mini App закрыты сразу (сессии погашены), действующая
   * ссылка погашена, не доделанные маркеты идущих волн свободны для других; данные и постоянные
   * закрепления сохраняются. Повтор — без изменений. После коммита — события `task.released`
   * (`operator_disabled`) и `task.changed` для SSE офиса и операторов.
   */
  async revoke(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<Operator> {
    const at = this.clock.now();
    const freed = await this.changes.locked(id, scope, async (record, tx) => {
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
      const tasks = await this.waveTasks.releaseUnfinished(id, tx);
      await this.notifyUnlinked(record.user, at, tx);
      const details = {
        sessions_revoked: sessions,
        invitations_revoked: retired.map((row) => row.id),
        released_task_id: lock?.taskId ?? null,
        freed_tasks: tasks.length,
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
      return { lock, tasks };
    });
    if (freed !== null) {
      if (freed.lock !== null) {
        await this.publishReleased(id, freed.lock, at);
      }
      await this.publishChanged(freed.tasks, at);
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

  private publishChanged(
    changed: readonly ChangedTask[],
    at: Date,
  ): Promise<void> {
    return this.events.publish(
      ...changed.map((task): DomainEvent => ({
        type: DomainEventType.TaskChanged,
        taskId: task.id,
        waveId: task.waveId,
        regionId: task.regionId,
        status: task.status,
        occurredAt: at.toISOString(),
      })),
    );
  }

  /** Вернуть оператора из архива (кнопка «Вернуть из архива»). */
  async restore(
    id: string,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    const issued = await this.changes.locked(id, scope, (record, tx) => {
      assertOperatorStatus(record, UserStatus.Disabled);
      return this.restoreIn(record, actor, tx);
    });
    return this.changes.withInvitation(id, scope, issued);
  }

  /**
   * Возврат внутри транзакции вызывающего: статус `invited`, привязка к Telegram снята, выдана
   * новая ссылка — оператор входит через бота заново (номер сверяется снова). Постоянно
   * закреплённые маркеты идущих волн, которые никто не взял, снова за ним.
   */
  async restoreIn(
    record: OperatorRecord,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<IssuedInvitation> {
    const { id, telegramId } = record.user;
    await this.repository.update(
      id,
      {
        status: UserStatus.Invited,
        telegramId: null,
        updatedBy: actor.actorId,
      },
      tx,
    );
    const reclaimed = await this.waveTasks.reclaimPermanent(
      id,
      record.regionIds,
      tx,
    );
    const issued = await this.changes.issue(record, actor, tx);
    const entry = {
      userId: id,
      invitationId: issued.invitation.id,
      actorId: actor.actorId,
    };
    await this.journal.record(
      { ...entry, event: AccessEventType.AccessRestored, telegramId },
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
        telegram_id: { old: telegramId, new: null },
        invitation_id: issued.invitation.id,
        reclaimed_tasks: reclaimed.length,
      },
      tx,
    );
    return issued;
  }

  /**
   * Сообщение оператору в бот «доступ закрыт» (`operator.unlinked`, контракт realtime-events.md):
   * в той же транзакции, что и отвязка, — отвязка без сообщения или сообщение без отвязки
   * невозможны. Без Telegram или с заблокированным ботом писать некому.
   */
  private async notifyUnlinked(
    user: OperatorRecord['user'],
    at: Date,
    tx: DbExecutor,
  ): Promise<void> {
    if (user.telegramId === null || user.botBlockedAt !== null) {
      return;
    }
    await this.outbox.enqueue(
      [
        {
          type: BotOutboxType.OperatorUnlinked,
          userId: user.id,
          dedupKey: `${BotOutboxType.OperatorUnlinked}:${user.id}:${at.toISOString()}`,
          telegramId: user.telegramId,
          language: user.locale,
          payload: {},
        },
      ],
      tx,
    );
  }
}
