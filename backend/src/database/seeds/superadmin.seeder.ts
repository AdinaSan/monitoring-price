import { sql } from 'drizzle-orm';
import { UserRole, UserStatus } from '../../common/enums';
import { hashPassword } from '../../common/security/password-hasher';
import { users } from '../schema';
import type { Seeder } from './seeder.interface';

/** Имя суперадмина из сида; меняется в профиле после первого входа. */
export const SEED_SUPERADMIN_FULL_NAME = 'Super Admin';

/**
 * Первый суперадмин из SEED_SUPERADMIN_EMAIL / SEED_SUPERADMIN_PASSWORD (логин = почта).
 * Создаётся, только если активного пользователя с таким логином нет: существующему
 * пароль не сбрасывается. Пароль хешируется argon2id и нигде не логируется.
 */
export const superadminSeeder: Seeder = {
  name: 'superadmin',
  async run({ db, env, logger }) {
    const { SEED_SUPERADMIN_EMAIL: email, SEED_SUPERADMIN_PASSWORD: password } =
      env;
    if (email === undefined || password === undefined) {
      logger.warn(
        'superadmin: SEED_SUPERADMIN_EMAIL / SEED_SUPERADMIN_PASSWORD not set, skipped',
      );
      return;
    }
    const login = email.toLowerCase();
    const inserted = await db
      .insert(users)
      .values({
        role: UserRole.Super,
        status: UserStatus.Active,
        fullName: SEED_SUPERADMIN_FULL_NAME,
        email: login,
        login,
        passwordHash: await hashPassword(password),
        passwordChangedAt: new Date(),
      })
      .onConflictDoNothing({
        target: users.login,
        where: sql`${users.archivedAt} is null`,
      })
      .returning({ id: users.id });
    logger.log(
      inserted.length > 0
        ? 'superadmin: created'
        : 'superadmin: already exists, password unchanged',
    );
  },
};
