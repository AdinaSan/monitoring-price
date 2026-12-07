import { Locale } from '../../src/common/constants/locale.constants';
import { UserRole, UserStatus } from '../../src/common/enums';
import { hashPassword } from '../../src/common/security/password-hasher';
import { regions, userRegions, users } from '../../src/database/schema';
import type { TestDatabase } from '../../src/database/testing/pglite-database';

/** Пароль всех тестовых сотрудников (только для e2e, к реальным учётным записям отношения не имеет). */
export const TEST_PASSWORD = 'Korzinka-test-2026';

export interface AdminFixtures {
  regions: { tashkent: string; samarkand: string };
  users: {
    superadmin: string;
    manager: string;
    approver: string;
    disabled: string;
    operator: string;
  };
}

/** Логины тестовых сотрудников. */
export const LOGINS = {
  superadmin: 'r.saidov',
  manager: 'd.yusupova',
  approver: 'l.nuriddinova',
  disabled: 'disabled.user',
  operator: 'operator.user',
} as const;

/** Регионы и сотрудники всех ролей: менеджер и утверждающий — в Ташкенте. */
export async function seedAdminFixtures(
  db: TestDatabase,
): Promise<AdminFixtures> {
  const [tashkent, samarkand] = await db
    .insert(regions)
    .values([
      {
        code: 'UZ-TK',
        nameRu: 'г. Ташкент',
        nameUz: 'Toshkent sh.',
        nameEn: 'Tashkent city',
        sortOrder: 1,
      },
      {
        code: 'UZ-SA',
        nameRu: 'Самаркандская обл.',
        nameUz: 'Samarqand v.',
        nameEn: 'Samarkand region',
        sortOrder: 2,
      },
    ])
    .returning({ id: regions.id });
  if (!tashkent || !samarkand) {
    throw new Error('Region fixtures were not created');
  }
  const passwordHash = await hashPassword(TEST_PASSWORD);
  const person = (
    login: string,
    role: UserRole,
    status = UserStatus.Active,
  ) => ({
    login,
    role,
    status,
    fullName: `Test ${login}`,
    email: `${login}@korzinka.test`,
    passwordHash,
    locale: Locale.Ru,
    phone: role === UserRole.Operator ? '+998901112233' : null,
  });
  const rows = await db
    .insert(users)
    .values([
      person(LOGINS.superadmin, UserRole.Super),
      person(LOGINS.manager, UserRole.Manager),
      person(LOGINS.approver, UserRole.Approver),
      person(LOGINS.disabled, UserRole.Manager, UserStatus.Disabled),
      person(LOGINS.operator, UserRole.Operator),
    ])
    .returning({ id: users.id, login: users.login });
  const idOf = (login: string): string => {
    const row = rows.find((candidate) => candidate.login === login);
    if (!row) {
      throw new Error(`User fixture ${login} was not created`);
    }
    return row.id;
  };
  const fixtures: AdminFixtures = {
    regions: { tashkent: tashkent.id, samarkand: samarkand.id },
    users: {
      superadmin: idOf(LOGINS.superadmin),
      manager: idOf(LOGINS.manager),
      approver: idOf(LOGINS.approver),
      disabled: idOf(LOGINS.disabled),
      operator: idOf(LOGINS.operator),
    },
  };
  await db.insert(userRegions).values(
    [
      fixtures.users.manager,
      fixtures.users.approver,
      fixtures.users.disabled,
    ].map((userId) => ({
      userId,
      regionId: tashkent.id,
    })),
  );
  return fixtures;
}
