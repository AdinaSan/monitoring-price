import { index, inet, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { appendOnlyColumns, userRef } from './entity-columns';

/**
 * Журнал аудита (ТЗ, раздел 9: audit_log; BE-1.09): изменения ролей, прав и сущностей —
 * кто, когда, что изменилось. Только добавление. `entity` — имя таблицы (`users`, `baskets`…),
 * `action` — код действия модуля (`create`, `update`, `archive`, `role_change`…);
 * `diff` — `{ "field": { "old": …, "new": … } }`. Пароли, токены и хеши в diff не пишутся.
 */
export const auditLog = pgTable(
  'audit_log',
  {
    ...appendOnlyColumns(),
    /** Кто совершил действие; null — система (фоновая задача, сид). */
    actorId: userRef('set null'),
    entity: text().notNull(),
    entityId: uuid(),
    action: text().notNull(),
    diff: jsonb(),
    ip: inet(),
    userAgent: text(),
    /** X-Request-Id запроса — связь с логами. */
    requestId: text(),
  },
  (t) => [
    index('audit_log_entity_idx').on(t.entity, t.entityId, t.createdAt),
    index('audit_log_actor_idx').on(t.actorId, t.createdAt),
  ],
);
