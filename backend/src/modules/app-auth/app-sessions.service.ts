import { Injectable } from '@nestjs/common';
import { SystemParameterKey, UserRole, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RequestMeta } from '../../common/http/request-meta';
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from '../../common/security/opaque-token';
import { addMs, Clock, MS_PER_HOUR } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { ParametersService } from '../parameters/parameters.service';
import { AppSessionsRepository } from './app-sessions.repository';
import { OperatorContactService } from './operator-contact.service';

/** Префикс токена Mini App: по нему токен узнаётся в логах и сканерах утечек. */
export const APP_SESSION_TOKEN_PREFIX = 'pm_app_';

export interface CreatedAppSession {
  /** Открытый токен — только в ответ клиенту, в БД — хеш. */
  token: string;
  expiresAt: Date;
}

export interface AuthenticatedOperator {
  operatorId: string;
  sessionId: string;
}

/**
 * Сессии Mini App (BE-1.10): Bearer-токен после проверки initData, срок — параметр
 * `app_session_ttl_hours` без продления (по истечении Mini App тихо входит заново).
 * Отключение оператора гасит все его сессии сразу.
 */
@Injectable()
export class AppSessionsService {
  constructor(
    private readonly repository: AppSessionsRepository,
    private readonly parameters: ParametersService,
    private readonly contacts: OperatorContactService,
    private readonly clock: Clock,
  ) {}

  async create(userId: string, meta: RequestMeta): Promise<CreatedAppSession> {
    const token = generateOpaqueToken(APP_SESSION_TOKEN_PREFIX);
    const now = this.clock.now();
    const ttlHours = await this.parameters.getInteger(
      SystemParameterKey.AppSessionTtlHours,
    );
    const expiresAt = addMs(now, ttlHours * MS_PER_HOUR);
    await this.repository.insert({
      userId,
      tokenHash: hashOpaqueToken(token),
      expiresAt,
      lastSeenAt: now,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { token, expiresAt };
  }

  /**
   * Проверка токена на каждом запросе `/app/**`:
   * отключённый оператор — 403 `OPERATOR_REVOKED` (даже если сессия уже погашена отключением);
   * нет сессии, завершена, не оператор — 401 `UNAUTHORIZED`; истекла — 401 `SESSION_EXPIRED`.
   */
  async authenticate(token: string): Promise<AuthenticatedOperator> {
    const found = await this.repository.findByTokenHash(hashOpaqueToken(token));
    if (!found || found.user.role !== UserRole.Operator) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    const { session, user } = found;
    if (user.archivedAt === null && user.status === UserStatus.Disabled) {
      throw await this.contacts.revokedError(user.id);
    }
    if (
      session.revokedAt !== null ||
      user.archivedAt !== null ||
      user.status !== UserStatus.Active
    ) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    if (session.expiresAt <= this.clock.now()) {
      throw new DomainException(ErrorCode.SESSION_EXPIRED);
    }
    return { operatorId: user.id, sessionId: session.id };
  }

  /** Завершить все сессии Mini App оператора (отвязка); журнал пишет вызывающий. */
  revokeAllForUser(
    userId: string,
    actorId: string | null,
    executor?: DbExecutor,
  ): Promise<number> {
    return this.repository.revokeAllForUser(
      userId,
      this.clock.now(),
      actorId,
      executor,
    );
  }
}
