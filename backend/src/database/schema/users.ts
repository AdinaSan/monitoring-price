import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { Locale } from '../../common/constants/locale.constants';
import { UserRole, UserStatus } from '../../common/enums';
import {
  archivedAt,
  createdAt,
  primaryId,
  timestamptz,
  updatedAt,
} from './columns.helpers';
import { E164_PHONE_PATTERN, sqlText } from './constraints';
import { localeEnum, userRoleEnum, userStatusEnum } from './enums';

/**
 * Пользователи всех ролей (ТЗ, разделы 2 и 9): операторы (Telegram) и офис (логин и пароль).
 * Регионы — в user_regions. Пароль — только хеш argon2id. Телефон — E.164.
 * Уникальность логина, почты, телефона и telegram_id — среди неархивных записей:
 * отвязанный оператор уходит в архив, по новому приглашению создаётся новая запись.
 */
export const users = pgTable(
  'users',
  {
    id: primaryId(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    updatedBy: uuid().references((): AnyPgColumn => users.id, {
      onDelete: 'set null',
    }),
    archivedAt: archivedAt(),

    role: userRoleEnum().notNull(),
    status: userStatusEnum().notNull().default(UserStatus.Active),
    fullName: text().notNull(),
    /** E.164; у оператора обязателен (вход по номеру из Telegram). */
    phone: text(),
    /** Telegram user id (до 52 бит — безопасно для number). Заполняется при активации. */
    telegramId: bigint({ mode: 'number' }),
    telegramUsername: text(),
    /** Почта в нижнем регистре: вход офиса и письма (Q-05). */
    email: text(),
    /** Логин офиса в нижнем регистре. */
    login: text(),
    /** Хеш argon2id в PHC-формате; сам пароль нигде не хранится. */
    passwordHash: text(),
    passwordChangedAt: timestamptz(),
    /**
     * Менеджер или утверждающий видит все регионы, включая добавленные позже: `user_regions` у него
     * заполнены всеми регионами, а новый регион назначается ему при создании. Суперадмину не нужен.
     */
    allRegions: boolean().notNull().default(false),
    /** Язык интерфейса и уведомлений; у оператора берётся из Telegram. */
    locale: localeEnum().notNull().default(Locale.Ru),
    /** Неудачные попытки входа подряд; сбрасывается при успешном входе (BE-1.04). */
    failedLoginCount: integer().notNull().default(0),
    /** До этого момента вход заблокирован (после N неудачных попыток). */
    loginLockedUntil: timestamptz(),
    lastLoginAt: timestamptz(),
    // locks
    /**
     * Пользователь заблокировал бота (Telegram 403, сообщает бот, BE-3.11): уведомления в outbox
     * не пишутся. Сбрасывается, когда пользователь снова пишет боту (`/start`).
     */
    botBlockedAt: timestamptz(),
  },
  (t) => [
    uniqueIndex('users_login_active_uq')
      .on(t.login)
      .where(sql`${t.archivedAt} is null`),
    uniqueIndex('users_email_active_uq')
      .on(t.email)
      .where(sql`${t.archivedAt} is null`),
    uniqueIndex('users_phone_active_uq')
      .on(t.phone)
      .where(sql`${t.archivedAt} is null`),
    uniqueIndex('users_telegram_id_active_uq')
      .on(t.telegramId)
      .where(sql`${t.archivedAt} is null`),
    index('users_role_status_idx').on(t.role, t.status),
    check(
      'users_phone_e164_chk',
      sql`${t.phone} ~ ${sqlText(E164_PHONE_PATTERN)}`,
    ),
    check('users_login_lower_chk', sql`${t.login} = lower(${t.login})`),
    check('users_email_lower_chk', sql`${t.email} = lower(${t.email})`),
    check(
      'users_operator_phone_chk',
      sql`${t.role} <> ${sqlText(UserRole.Operator)} or ${t.phone} is not null`,
    ),
    check(
      'users_office_login_chk',
      sql`${t.role} = ${sqlText(UserRole.Operator)} or ${t.login} is not null`,
    ),
    check('users_failed_login_count_chk', sql`${t.failedLoginCount} >= 0`),
  ],
);
