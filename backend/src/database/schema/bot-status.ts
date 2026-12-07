import { sql } from 'drizzle-orm';
import { check, pgTable, smallint } from 'drizzle-orm/pg-core';
import { timestamptz } from './columns.helpers';

/** Единственная строка таблицы `bot_status`: `id` всегда равен этому значению. */
export const BOT_STATUS_ROW_ID = 1;

/**
 * Пульс Telegram-бота (BOT-4.06): одна строка с моментом последнего heartbeat.
 * Бот периодически вызывает `POST /internal/bot/heartbeat`, админка по этому значению
 * показывает «онлайн» / «не в сети» (`GET /admin/bot/status`).
 */
export const botStatus = pgTable(
  'bot_status',
  {
    id: smallint().primaryKey().default(BOT_STATUS_ROW_ID),
    lastSeenAt: timestamptz().notNull(),
  },
  (t) => [check('bot_status_single_row_chk', sql`${t.id} = 1`)],
);
