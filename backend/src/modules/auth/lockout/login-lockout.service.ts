import { Injectable } from '@nestjs/common';
import { SystemParameterKey } from '../../../common/enums';
import { Clock, MS_PER_MINUTE } from '../../../common/time/clock';
import { ParametersService } from '../../parameters/parameters.service';
import { AuthUsersRepository } from '../auth-users.repository';
import {
  type LockoutSettings,
  type LockState,
  stateFromFailureHistory,
} from './lockout-policy';
import { LoginAttemptsRepository } from './login-attempts.repository';

/** Хранение счётчика блокировки: у пользователя — в users, у несуществующего логина — в журнале попыток. */
@Injectable()
export class LoginLockoutService {
  constructor(
    private readonly parameters: ParametersService,
    private readonly users: AuthUsersRepository,
    private readonly attempts: LoginAttemptsRepository,
    private readonly clock: Clock,
  ) {}

  async settings(): Promise<LockoutSettings> {
    const [maxAttempts, lockoutMinutes] = await Promise.all([
      this.parameters.getInteger(SystemParameterKey.LoginMaxFailedAttempts),
      this.parameters.getInteger(SystemParameterKey.LoginLockoutMinutes),
    ]);
    return { maxAttempts, lockoutMs: lockoutMinutes * MS_PER_MINUTE };
  }

  async unknownLoginState(
    login: string,
    settings: LockoutSettings,
  ): Promise<LockState> {
    const history = await this.attempts.unknownLoginFailures(login);
    return stateFromFailureHistory(
      history.failures,
      history.lastFailureAt,
      settings,
    );
  }

  registerUserFailure(
    userId: string,
    settings: LockoutSettings,
  ): Promise<LockState> {
    return this.users.registerFailure(userId, settings, this.clock.now());
  }

  resetUser(userId: string): Promise<void> {
    return this.users.resetFailures(userId);
  }
}
