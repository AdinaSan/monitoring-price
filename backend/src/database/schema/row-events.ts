import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { appendOnlyColumns, userRef } from './entity-columns';
import { changeSourceEnum, rowEventActionEnum } from './enums';
import { taskRows } from './task-rows';

/**
 * История строки (ТЗ, раздел 7, правило 7; раздел 9: row_event; BE-3.08): кто, когда,
 * что было, что стало. Только добавление; old_value/new_value — снимок изменённых полей
 * строки в snake_case (`{"shelf_price": 12500, "status": "entered"}`).
 * Благодарности («Спасибо») — тоже события: из них строится сводка оператору в 19:00.
 */
export const rowEvents = pgTable(
  'row_events',
  {
    ...appendOnlyColumns(),
    rowId: uuid()
      .notNull()
      .references(() => taskRows.id, { onDelete: 'restrict' }),
    /** Кто совершил действие; null — система. */
    actorId: userRef(),
    action: rowEventActionEnum().notNull(),
    source: changeSourceEnum().notNull(),
    oldValue: jsonb(),
    newValue: jsonb(),
    /** Причина возврата, комментарий к правке или благодарности. */
    comment: text(),
    /** Причина возврата на доработку кодом (`photo`, `price`, `analog`, `other`; BE-5.03). */
    reason: text(),
    /** Версия строки после изменения (task_rows.version). */
    rowVersion: integer().notNull(),
  },
  (t) => [
    index('row_events_row_created_idx').on(t.rowId, t.createdAt),
    index('row_events_actor_created_idx').on(t.actorId, t.createdAt),
    index('row_events_action_created_idx').on(t.action, t.createdAt),
    check('row_events_row_version_chk', sql`${t.rowVersion} > 0`),
  ],
);
