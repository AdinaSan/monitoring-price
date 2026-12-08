import { jsonb, pgTable, uuid } from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.helpers';
import { users } from './users';

/**
 * Раскладка дашборда пользователя (BE-7.04): виджеты по порядку — тип, размер, фильтры.
 * Одна строка на пользователя; нет строки — раскладка по умолчанию для роли.
 * `widgets` проверяется схемой zod при записи и при чтении (виджет снятого типа отбрасывается).
 */
export const dashboardLayouts = pgTable('dashboard_layouts', {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  widgets: jsonb().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
