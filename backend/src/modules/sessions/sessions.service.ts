import { Injectable } from '@nestjs/common';
import { SESSION_TOUCH_INTERVAL_MS } from '../../common/constants/auth.constants';
import { SystemParameterKey, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import type { RequestMeta } from '../../common/http/request-meta';
import { addMs, Clock, MS_PER_DAY, MS_PER_HOUR } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import type { DbExecutor } from '../../database/database.types';
import { isOfficeRole, type OfficeRole } from '../access/permission.enum';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { ParametersService } from '../parameters/parameters.service';
import type { SessionView } from './dto/sessions.dto';
import { generateSessionToken, hashSessionToken } from './session-token';
import { type SessionRow, SessionsRepository } from './sessions.repository';
import { toSessionView } from './sessions.mapper';

export interface CreatedSession {
  /** Открытый токен — только для cookie, нигде не хранится. */
  token: string;
  sessionId: string;
  remember: boolean;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  sessionId: string;
  userId: string;
  role: OfficeRole;
  remember: boolean;
  /** Новый срок, если сессия продлена этим запросом (тогда cookie «Запомнить меня» переиздаётся). */
  renewedUntil: Date | null;
}

/**
 * Сессии админки (BE-1.03, BE-1.05): выдача, проверка со скользящим сроком, завершение.
 * Срок — параметры системы: без «Запомнить меня» — admin_session_ttl_hours бездействия,
 * с ним — admin_session_remember_ttl_days; любая активность продлевает срок заново, но не дальше
 * абсолютного предела ADMIN_SESSION_MAX_DAYS от входа (BE-6.02): потом — повторный вход.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly repository: SessionsRepository,
    private readonly parameters: ParametersService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    private readonly config: AppConfigService,
  ) {}

  async create(
    userId: string,
    remember: boolean,
    meta: RequestMeta,
  ): Promise<CreatedSession> {
    const token = generateSessionToken();
    const now = this.clock.now();
    const expiresAt = addMs(now, await this.ttlMs(remember));
    const row = await this.repository.insert({
      userId,
      tokenHash: hashSessionToken(token),
      rememberMe: remember,
      expiresAt,
      lastSeenAt: now,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { token, sessionId: row.id, remember, expiresAt };
  }

  /** 401 `UNAUTHORIZED` — нет такой сессии или доступ закрыт; 401 `SESSION_EXPIRED` — истекла. */
  async authenticate(token: string): Promise<AuthenticatedSession> {
    const found = await this.repository.findLiveByTokenHash(
      hashSessionToken(token),
    );
    if (!found) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    const { session, user } = found;
    const now = this.clock.now();
    if (session.expiresAt <= now) {
      throw new DomainException(ErrorCode.SESSION_EXPIRED);
    }
    const role = user.role;
    if (
      user.archivedAt !== null ||
      user.status !== UserStatus.Active ||
      !isOfficeRole(role)
    ) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    return {
      sessionId: session.id,
      userId: session.userId,
      role,
      remember: session.rememberMe,
      renewedUntil: await this.slide(session, now),
    };
  }

  async revokeByToken(token: string): Promise<void> {
    await this.repository.revokeByTokenHash(
      hashSessionToken(token),
      this.clock.now(),
    );
  }

  async listLive(
    userId: string,
    currentSessionId: string,
  ): Promise<SessionView[]> {
    const rows = await this.repository.listLive(userId, this.clock.now());
    return rows.map((row) => toSessionView(row, currentSessionId));
  }

  /** Завершить свой сеанс; чужой, завершённый или несуществующий — 404 `NOT_FOUND`. */
  async revokeOwn(sessionId: string, actor: ActorContext): Promise<void> {
    const revoked = await this.repository.revoke({
      userId: actor.actorId,
      sessionId,
      revokedAt: this.clock.now(),
      revokedBy: actor.actorId,
    });
    if (revoked.length === 0) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    await this.audit.record({
      actor,
      entity: AuditEntity.Sessions,
      entityId: sessionId,
      action: AuditAction.SessionRevoke,
    });
  }

  /** Завершить все свои сеансы, кроме текущего. */
  async revokeOthers(
    currentSessionId: string,
    actor: ActorContext,
  ): Promise<number> {
    const revoked = await this.repository.revoke({
      userId: actor.actorId,
      exceptSessionId: currentSessionId,
      revokedAt: this.clock.now(),
      revokedBy: actor.actorId,
    });
    if (revoked.length > 0) {
      await this.audit.record({
        actor,
        entity: AuditEntity.Sessions,
        entityId: null,
        action: AuditAction.SessionRevokeOthers,
        diff: { user_id: actor.actorId, session_ids: revoked },
      });
    }
    return revoked.length;
  }

  /** Завершить все сеансы пользователя (отключение, сброс пароля); аудит пишет вызывающий. */
  async revokeAllForUser(
    userId: string,
    actor: ActorContext | null,
    executor?: DbExecutor,
  ): Promise<number> {
    const revoked = await this.repository.revoke(
      {
        userId,
        revokedAt: this.clock.now(),
        revokedBy: actor?.actorId ?? null,
      },
      executor,
    );
    return revoked.length;
  }

  private async slide(session: SessionRow, now: Date): Promise<Date | null> {
    if (
      now.getTime() - session.lastSeenAt.getTime() <
      SESSION_TOUCH_INTERVAL_MS
    ) {
      return null;
    }
    const sliding = addMs(now, await this.ttlMs(session.rememberMe));
    const expiresAt = new Date(
      Math.min(sliding.getTime(), this.absoluteLimit(session).getTime()),
    );
    await this.repository.touch(session.id, now, expiresAt);
    return expiresAt;
  }

  /** Абсолютный предел: вход + ADMIN_SESSION_MAX_DAYS, продление его не сдвигает. */
  private absoluteLimit(session: SessionRow): Date {
    return addMs(
      session.createdAt,
      this.config.get('ADMIN_SESSION_MAX_DAYS') * MS_PER_DAY,
    );
  }

  private async ttlMs(remember: boolean): Promise<number> {
    return remember
      ? (await this.parameters.getInteger(
          SystemParameterKey.AdminSessionRememberTtlDays,
        )) * MS_PER_DAY
      : (await this.parameters.getInteger(
          SystemParameterKey.AdminSessionTtlHours,
        )) * MS_PER_HOUR;
  }
}
