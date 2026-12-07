import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { UserRole, UserStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { users } from '../../database/schema';
import {
  afterFailure,
  type LockoutSettings,
  type LockState,
} from './lockout/lockout-policy';

const LOGIN_COLUMNS = {
  id: users.id,
  role: users.role,
  status: users.status,
  passwordHash: users.passwordHash,
  failedLoginCount: users.failedLoginCount,
  loginLockedUntil: users.loginLockedUntil,
};

/** Запросы к users, нужные входу. Сотрудниками как сущностью управляет модуль users. */
@Injectable()
export class AuthUsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Неархивный пользователь по логину (логин хранится в нижнем регистре). */
  async findByLogin(login: string) {
    const [row] = await this.db
      .select(LOGIN_COLUMNS)
      .from(users)
      .where(and(eq(users.login, login), isNull(users.archivedAt)));
    return row;
  }

  /** Профиль для `Me`. */
  async findProfile(userId: string) {
    const [row] = await this.db
      .select({
        id: users.id,
        login: users.login,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        locale: users.locale,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.archivedAt)));
    return row;
  }

  /** Атомарно учесть неудачу: строка блокируется на время пересчёта (параллельные попытки). */
  registerFailure(
    userId: string,
    settings: LockoutSettings,
    now: Date,
  ): Promise<LockState> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          failedCount: users.failedLoginCount,
          lockedUntil: users.loginLockedUntil,
        })
        .from(users)
        .where(eq(users.id, userId))
        .for('update');
      const next = afterFailure(
        {
          failedCount: row?.failedCount ?? 0,
          lockedUntil: row?.lockedUntil ?? null,
        },
        settings,
        now,
      );
      await tx
        .update(users)
        .set({
          failedLoginCount: next.failedCount,
          loginLockedUntil: next.lockedUntil,
        })
        .where(eq(users.id, userId));
      return next;
    });
  }

  async resetFailures(userId: string): Promise<void> {
    await this.db
      .update(users)
      .set({ failedLoginCount: 0, loginLockedUntil: null })
      .where(eq(users.id, userId));
  }

  async markLoggedIn(userId: string, at: Date): Promise<void> {
    await this.db
      .update(users)
      .set({ lastLoginAt: at })
      .where(eq(users.id, userId));
  }

  /** Самый давний активный суперадмин — контакт по умолчанию для экрана «Нет доступа». */
  async findFirstActiveSuperadmin() {
    const [row] = await this.db
      .select({
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        login: users.login,
      })
      .from(users)
      .where(
        and(
          eq(users.role, UserRole.Super),
          eq(users.status, UserStatus.Active),
          isNull(users.archivedAt),
        ),
      )
      .orderBy(asc(users.createdAt))
      .limit(1);
    return row;
  }
}
