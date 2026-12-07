import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, isNull, max } from 'drizzle-orm';
import { LoginFailureReason } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database } from '../../../database/database.types';
import { loginAttempts } from '../../../database/schema';

export interface LoginAttemptRecord {
  /** Логин как введён, в нижнем регистре (в том числе несуществующий). */
  login: string;
  userId: string | null;
  success: boolean;
  failureReason: LoginFailureReason | null;
  ip: string | null;
  userAgent: string | null;
  /** Время попытки по часам приложения: по нему считается блокировка несуществующего логина. */
  createdAt: Date;
}

export interface FailureHistory {
  failures: number;
  lastFailureAt: Date | null;
}

/** Журнал попыток входа в админку (BE-1.04). Пароль не пишется ни в каком виде. */
@Injectable()
export class LoginAttemptsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async record(attempt: LoginAttemptRecord): Promise<void> {
    await this.db.insert(loginAttempts).values(attempt);
  }

  /** Неудачи «неверный логин или пароль» по логину без пользователя (несуществующий логин). */
  async unknownLoginFailures(login: string): Promise<FailureHistory> {
    const [row] = await this.db
      .select({
        failures: count(),
        lastFailureAt: max(loginAttempts.createdAt),
      })
      .from(loginAttempts)
      .where(
        and(
          eq(loginAttempts.login, login),
          isNull(loginAttempts.userId),
          eq(
            loginAttempts.failureReason,
            LoginFailureReason.InvalidCredentials,
          ),
        ),
      );
    return {
      failures: row?.failures ?? 0,
      lastFailureAt: row?.lastFailureAt ?? null,
    };
  }
}
