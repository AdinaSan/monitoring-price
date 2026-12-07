import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { InvitationStatus } from '../../common/enums';
import { timestamptz } from './columns.helpers';
import { E164_PHONE_PATTERN, sqlText } from './constraints';
import { appendOnlyColumns, baseColumns, userRef } from './entity-columns';
import { accessEventTypeEnum, invitationStatusEnum } from './enums';
import { users } from './users';

/**
 * Ссылки-приглашения операторов (ТЗ, разделы 2 и 9; BE-1.11). Срок — параметр системы
 * (72 ч), ссылка одноразовая. Оператор создаётся в users со статусом invited в момент
 * приглашения (имя и регионы задаются там же), приглашение ссылается на него.
 * Токен хранится только как хеш. Перевыпуск: старое приглашение → revoked, новое → active
 * (в одной транзакции) — активное приглашение на номер одно.
 */
export const invitations = pgTable(
  'invitations',
  {
    ...baseColumns(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Номер E.164, с которым сверяется номер из Telegram при входе. */
    phone: text().notNull(),
    tokenHash: text().notNull().unique('invitations_token_hash_uq'),
    status: invitationStatusEnum().notNull().default(InvitationStatus.Active),
    expiresAt: timestamptz().notNull(),
    usedAt: timestamptz(),
    /** Telegram-аккаунт, активировавший ссылку. */
    usedByTelegramId: bigint({ mode: 'number' }),
    revokedAt: timestamptz(),
    revokedBy: userRef('set null'),
    createdBy: userRef().notNull(),
  },
  (t) => [
    uniqueIndex('invitations_phone_active_uq')
      .on(t.phone)
      .where(sql`${t.status} = ${sqlText(InvitationStatus.Active)}`),
    index('invitations_user_idx').on(t.userId),
    check(
      'invitations_phone_e164_chk',
      sql`${t.phone} ~ ${sqlText(E164_PHONE_PATTERN)}`,
    ),
    check(
      'invitations_used_chk',
      sql`${t.status} <> ${sqlText(InvitationStatus.Used)} or ${t.usedAt} is not null`,
    ),
  ],
);

/**
 * Журнал доступа операторов (BE-1.13; ТЗ, раздел 2): приглашение, активация, номер не совпал,
 * посторонний, отвязка, смена роли. Пишется и для попыток без пользователя (user_id = null).
 */
export const accessEvents = pgTable(
  'access_events',
  {
    ...appendOnlyColumns(),
    event: accessEventTypeEnum().notNull(),
    userId: userRef('set null'),
    invitationId: uuid().references(() => invitations.id, {
      onDelete: 'set null',
    }),
    /** Кто совершил действие в офисе; null — сам оператор или система. */
    actorId: userRef('set null'),
    telegramId: bigint({ mode: 'number' }),
    /** Номер, которым поделились в Telegram (E.164), — для разбора «номер не совпал». */
    phone: text(),
    details: jsonb(),
  },
  (t) => [
    index('access_events_user_created_idx').on(t.userId, t.createdAt),
    index('access_events_event_created_idx').on(t.event, t.createdAt),
  ],
);
