import { Injectable } from '@nestjs/common';
import { HttpHeader } from '../../common/constants/http-headers.constants';
import { LoginFailureReason, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { RequestMeta } from '../../common/http/request-meta';
import { Clock, MS_PER_SECOND } from '../../common/time/clock';
import { isOfficeRole } from '../access/permission.enum';
import {
  type CreatedSession,
  SessionsService,
} from '../sessions/sessions.service';
import { AuthUsersRepository } from './auth-users.repository';
import { AccessDeniedReason } from './dto/auth-errors.dto';
import type { LoginRequest } from './dto/login.dto';
import type { Me } from './dto/me.dto';
import {
  attemptsLeft,
  isLocked,
  type LockoutSettings,
  type LockState,
} from './lockout/lockout-policy';
import { LoginAttemptsRepository } from './lockout/login-attempts.repository';
import { LoginLockoutService } from './lockout/login-lockout.service';
import { MeService } from './me.service';
import { PasswordVerifier } from './password-verifier';
import { SuperadminContactService } from './superadmin-contact.service';

export interface LoginResult {
  me: Me;
  session: CreatedSession;
}

type LoginUser = NonNullable<
  Awaited<ReturnType<AuthUsersRepository['findByLogin']>>
>;

/**
 * Вход в админку (BE-1.03, BE-1.04). Порядок проверок не выдаёт, существует ли логин:
 * блокировка → пароль (для неизвестного логина — сверка с «пустым» хешем) → статус и роль.
 * Отключённость и отсутствие роли сообщаются только после верного пароля.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: AuthUsersRepository,
    private readonly lockout: LoginLockoutService,
    private readonly attempts: LoginAttemptsRepository,
    private readonly passwords: PasswordVerifier,
    private readonly contacts: SuperadminContactService,
    private readonly sessions: SessionsService,
    private readonly me: MeService,
    private readonly clock: Clock,
  ) {}

  async login(request: LoginRequest, meta: RequestMeta): Promise<LoginResult> {
    const settings = await this.lockout.settings();
    const user = await this.users.findByLogin(request.login);
    const record = (userId: string | null, reason: LoginFailureReason | null) =>
      this.attempts.record({
        login: request.login,
        userId,
        success: reason === null,
        failureReason: reason,
        ip: meta.ip,
        userAgent: meta.userAgent,
        createdAt: this.clock.now(),
      });

    if (!user) {
      return this.rejectUnknownLogin(request, settings, record);
    }
    const state = {
      failedCount: user.failedLoginCount,
      lockedUntil: user.loginLockedUntil,
    };
    if (isLocked(state, this.clock.now())) {
      await record(user.id, LoginFailureReason.Locked);
      throw this.lockedError(state);
    }
    if (!(await this.passwords.verify(user.passwordHash, request.password))) {
      const next = await this.lockout.registerUserFailure(user.id, settings);
      await record(user.id, LoginFailureReason.InvalidCredentials);
      throw this.failureError(next, settings);
    }
    await this.lockout.resetUser(user.id);
    await this.assertAdminAccess(user, () =>
      record(user.id, LoginFailureReason.Disabled),
    );

    const session = await this.sessions.create(user.id, request.remember, meta);
    await this.users.markLoggedIn(user.id, this.clock.now());
    await record(user.id, null);
    return { me: await this.me.getMe(user.id), session };
  }

  private async rejectUnknownLogin(
    request: LoginRequest,
    settings: LockoutSettings,
    record: (userId: null, reason: LoginFailureReason) => Promise<void>,
  ): Promise<never> {
    const state = await this.lockout.unknownLoginState(request.login, settings);
    if (isLocked(state, this.clock.now())) {
      await record(null, LoginFailureReason.Locked);
      throw this.lockedError(state);
    }
    await this.passwords.verifyDummy(request.password);
    await record(null, LoginFailureReason.InvalidCredentials);
    const next = await this.lockout.unknownLoginState(request.login, settings);
    throw this.failureError(next, settings);
  }

  /** Отключён или без офисной роли — 403 с контактом суперадмина (после верного пароля). */
  private async assertAdminAccess(
    user: LoginUser,
    recordDenied: () => Promise<void>,
  ) {
    const reason =
      user.status !== UserStatus.Active
        ? AccessDeniedReason.Disabled
        : isOfficeRole(user.role)
          ? null
          : AccessDeniedReason.NoRole;
    if (reason === null) {
      return;
    }
    await recordDenied();
    throw new DomainException(ErrorCode.AUTH_ACCESS_DENIED, {
      reason,
      contact: await this.contacts.getContact(),
    });
  }

  private failureError(
    state: LockState,
    settings: LockoutSettings,
  ): DomainException {
    if (isLocked(state, this.clock.now())) {
      return this.lockedError(state);
    }
    return new DomainException(ErrorCode.AUTH_INVALID_CREDENTIALS, {
      attempts_left: attemptsLeft(state, settings),
    });
  }

  private lockedError(state: LockState): DomainException {
    const lockedUntil = state.lockedUntil ?? this.clock.now();
    const retryAfterSeconds = Math.max(
      Math.ceil(
        (lockedUntil.getTime() - this.clock.now().getTime()) / MS_PER_SECOND,
      ),
      0,
    );
    return new DomainException(
      ErrorCode.AUTH_LOCKED,
      {
        locked_until: lockedUntil.toISOString(),
        retry_after_seconds: retryAfterSeconds,
      },
      { headers: { [HttpHeader.RetryAfter]: String(retryAfterSeconds) } },
    );
  }
}
