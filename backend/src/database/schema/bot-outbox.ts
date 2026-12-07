import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { BotOutboxType } from '../../common/enums';
import { createdAt, primaryId, timestamptz } from './columns.helpers';
import { localeEnum } from './enums';
import { users } from './users';

export const botOutboxTypeEnum = pgEnum('bot_outbox_type', BotOutboxType);

/**
 * Outbox уведомлений бота (BE-3.11): запись появляется в БД в момент события и потом
 * выгружается в Redis Streams (`BOT_OUTBOX_STREAM`). Так уведомление не теряется, пока Redis
 * недоступен: релей дошлёт его при следующем тике. `id` — id события для бота (идемпотентность:
 * повторный XADD той же записи бот отбросит по `id`). `dedup_key` не даёт поставить одно
 * уведомление дважды (например, `task.assigned` — одно на оператора на волну).
 * `telegram_id` и язык фиксируются на момент события.
 */
export const botOutbox = pgTable(
  'bot_outbox',
  {
    id: primaryId(),
    createdAt: createdAt(),
    type: botOutboxTypeEnum().notNull(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Ключ дедупликации: `<тип>:<объект>:<пользователь>`. */
    dedupKey: text().notNull(),
    telegramId: bigint({ mode: 'number' }).notNull(),
    language: localeEnum().notNull(),
    /** Данные для шаблона бота (JSON-объект, контракт по `type`). */
    payload: jsonb().$type<Record<string, unknown>>().notNull(),
    /** Записано в Redis Streams (XADD); null — ещё ждёт выгрузки. */
    publishedAt: timestamptz(),
    /** Id записи в потоке Redis (`1734567890123-0`). */
    streamEntryId: text(),
    /** Неудачных попыток XADD при доступном Redis. */
    attempts: integer().notNull().default(0),
    lastError: text(),
    /** Попытки исчерпаны — запись ушла в поток dead-letter. */
    deadAt: timestamptz(),
  },
  (t) => [
    uniqueIndex('bot_outbox_dedup_uq').on(t.dedupKey),
    index('bot_outbox_pending_idx')
      .on(t.createdAt)
      .where(sql`${t.publishedAt} is null and ${t.deadAt} is null`),
    index('bot_outbox_user_idx').on(t.userId),
    check('bot_outbox_attempts_chk', sql`${t.attempts} >= 0`),
  ],
);
