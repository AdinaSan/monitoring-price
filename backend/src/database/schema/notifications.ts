import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  createdAt,
  primaryId,
  timestamptz,
  updatedAt,
} from './columns.helpers';
import { baseColumns } from './entity-columns';
import {
  localeEnum,
  notificationChannelEnum,
  notificationEventEnum,
} from './enums';
import { users } from './users';

/**
 * Шаблоны уведомлений на 3 языках и их включение (ТЗ, разделы 4 и 5: «Телеграм-бот»;
 * BE-4.09, BE-4.11). Оператору — Telegram, офису — почта (Q-05). Тема — только для почты,
 * кнопка — только для Telegram. Тексты по умолчанию живут в коде (модуль notification-templates),
 * здесь — правки офиса: null в тексте = текст по умолчанию; нет строки = всё по умолчанию.
 * Подстановки в тексте — `{{name}}`, список переменных на событие задаёт модуль уведомлений.
 */
export const notificationTemplates = pgTable(
  'notification_templates',
  {
    ...baseColumns(),
    event: notificationEventEnum().notNull(),
    channel: notificationChannelEnum().notNull(),
    isEnabled: boolean().notNull().default(true),
    subjectRu: text(),
    subjectUz: text(),
    subjectEn: text(),
    bodyRu: text(),
    bodyUz: text(),
    bodyEn: text(),
    buttonRu: text(),
    buttonUz: text(),
    buttonEn: text(),
  },
  (t) => [
    unique('notification_templates_event_channel_uq').on(t.event, t.channel),
  ],
);

/**
 * Личные подписки сотрудника офиса на письма («Мой профиль», BE-4.11).
 * Нет записи — действует значение по умолчанию (подписан).
 */
export const userNotificationSubscriptions = pgTable(
  'user_notification_subscriptions',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    event: notificationEventEnum().notNull(),
    channel: notificationChannelEnum().notNull(),
    isEnabled: boolean().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.event, t.channel] })],
);

/**
 * Outbox писем офису (BE-4.11): письмо собирается (тема и текст на языке получателя) и пишется
 * в момент события, отправка по SMTP — частым тиком с повторами. Так письмо не теряется, пока
 * SMTP недоступен. `dedup_key` не даёт отправить одно письмо дважды: `<событие>:<объект>:<пользователь>`.
 */
export const emailOutbox = pgTable(
  'email_outbox',
  {
    id: primaryId(),
    createdAt: createdAt(),
    event: notificationEventEnum().notNull(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dedupKey: text().notNull(),
    /** Адрес и язык фиксируются на момент события. */
    email: text().notNull(),
    language: localeEnum().notNull(),
    subject: text().notNull(),
    body: text().notNull(),
    /** Когда пробовать отправить; после ошибки сдвигается с растущей задержкой. */
    nextAttemptAt: timestamptz().notNull(),
    attempts: integer().notNull().default(0),
    lastError: text(),
    sentAt: timestamptz(),
    /** Попытки исчерпаны — письмо больше не отправляется. */
    deadAt: timestamptz(),
  },
  (t) => [
    uniqueIndex('email_outbox_dedup_uq').on(t.dedupKey),
    index('email_outbox_pending_idx')
      .on(t.nextAttemptAt)
      .where(sql`${t.sentAt} is null and ${t.deadAt} is null`),
    index('email_outbox_user_idx').on(t.userId),
    check('email_outbox_attempts_chk', sql`${t.attempts} >= 0`),
  ],
);
