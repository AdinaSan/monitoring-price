import {
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { timestamptz } from './columns.helpers';
import { appendOnlyColumns } from './entity-columns';
import { users } from './users';

/**
 * Ключи идемпотентности (заголовок `Idempotency-Key`; WA-4.05, BE-3.05, BE-4.06):
 * повтор офлайн-отправки с тем же ключом возвращает сохранённый ответ, а не применяется снова.
 * Ключ уникален в пределах пользователя. response_status = null — запрос ещё выполняется.
 * request_hash — хеш метода, пути и тела: тот же ключ с другим телом → 422.
 */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    ...appendOnlyColumns(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    key: text().notNull(),
    requestMethod: text().notNull(),
    requestPath: text().notNull(),
    requestHash: text().notNull(),
    responseStatus: smallint(),
    responseBody: jsonb(),
    completedAt: timestamptz(),
    /** После этого момента запись удаляет фоновая очистка. */
    expiresAt: timestamptz().notNull(),
  },
  (t) => [
    unique('idempotency_keys_user_key_uq').on(t.userId, t.key),
    index('idempotency_keys_expires_idx').on(t.expiresAt),
  ],
);
