import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { Clock } from '../../common/time/clock';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import type { SessionView } from './dto/sessions.dto';
import { toSessionView } from './sessions.mapper';
import { SessionsRepository } from './sessions.repository';

/**
 * Сеансы другого сотрудника для суперадмина: посмотреть и завершить (например, при утере
 * устройства). Своих сеансов это не касается — для них `MySessionsController`.
 * Каждое завершение пишется в аудит в одной транзакции с самим завершением.
 */
@Injectable()
export class UserSessionsService {
  constructor(
    private readonly repository: SessionsRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(userId: string, currentSessionId: string): Promise<SessionView[]> {
    const rows = await this.repository.listLive(userId, this.clock.now());
    return rows.map((row) => toSessionView(row, currentSessionId));
  }

  /** Завершить один сеанс сотрудника; чужой, завершённый или несуществующий — 404 `NOT_FOUND`. */
  async revokeOne(
    userId: string,
    sessionId: string,
    actor: ActorContext,
  ): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const revoked = await this.repository.revoke(
        {
          userId,
          sessionId,
          revokedAt: this.clock.now(),
          revokedBy: actor.actorId,
        },
        tx,
      );
      if (revoked.length === 0) {
        throw new DomainException(ErrorCode.NOT_FOUND);
      }
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Sessions,
          entityId: sessionId,
          action: AuditAction.SessionRevoke,
          diff: { user_id: userId, by_admin: true },
        },
        tx,
      );
    });
  }

  /** Завершить все сеансы сотрудника; возвращает число завершённых. */
  revokeAll(userId: string, actor: ActorContext): Promise<number> {
    return this.repository.transaction(async (tx) => {
      const revoked = await this.repository.revoke(
        {
          userId,
          revokedAt: this.clock.now(),
          revokedBy: actor.actorId,
        },
        tx,
      );
      if (revoked.length > 0) {
        await this.audit.record(
          {
            actor,
            entity: AuditEntity.Sessions,
            entityId: null,
            action: AuditAction.SessionRevokeAll,
            diff: { user_id: userId, session_ids: revoked },
          },
          tx,
        );
      }
      return revoked.length;
    });
  }
}
