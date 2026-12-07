import { sql } from 'drizzle-orm';
import { boolean, index, inet, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { timestamptz } from './columns.helpers';
import { appendOnlyColumns, userRef } from './entity-columns';
import { loginFailureReasonEnum, sessionKindEnum } from './enums';
import { users } from './users';

/**
 * Сессии админки (cookie) и Mini App (Bearer после проверки initData), BE-1.03, BE-1.05, BE-1.10.
 * Хранится только хеш токена (SHA-256): утечка таблицы не даёт войти.
 * Завершение сеанса — revoked_at; истёкшие удаляет фоновая задача.
 */
export const sessions = pgTable(
  'sessions',
  {
    ...appendOnlyColumns(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: sessionKindEnum().notNull(),
    tokenHash: text().notNull().unique('sessions_token_hash_uq'),
    /** «Запомнить меня» — длинный срок сессии (Q-19). */
    rememberMe: boolean().notNull().default(false),
    expiresAt: timestamptz().notNull(),
    lastSeenAt: timestamptz().notNull().defaultNow(),
    ip: inet(),
    userAgent: text(),
    revokedAt: timestamptz(),
    /** Кто завершил: сам пользователь или суперадмин. */
    revokedBy: userRef('set null'),
  },
  (t) => [
    index('sessions_user_active_idx')
      .on(t.userId)
      .where(sql`${t.revokedAt} is null`),
    index('sessions_expires_at_idx').on(t.expiresAt),
  ],
);

/**
 * Журнал попыток входа в админку (BE-1.04). Логин хранится как введён (в нижнем регистре),
 * в том числе несуществующий; пароль не хранится ни в каком виде.
 */
export const loginAttempts = pgTable(
  'login_attempts',
  {
    ...appendOnlyColumns(),
    login: text().notNull(),
    userId: userRef('set null'),
    success: boolean().notNull(),
    failureReason: loginFailureReasonEnum(),
    ip: inet(),
    userAgent: text(),
  },
  (t) => [
    index('login_attempts_login_created_idx').on(t.login, t.createdAt),
    index('login_attempts_user_created_idx').on(t.userId, t.createdAt),
  ],
);
