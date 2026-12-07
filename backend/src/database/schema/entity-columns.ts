import { uuid } from 'drizzle-orm/pg-core';
import { archivedAt, createdAt, primaryId, updatedAt } from './columns.helpers';
import { users } from './users';

/*
 * Общие колонки сущностей ТЗ (раздел 9): created_at, updated_at, кто изменил (updated_by).
 * Мягкое удаление archived_at — только там, где ТЗ хранит историю (archivableColumns).
 * Таблица users объявляет эти колонки сама (ссылка на себя), остальные — через эти хелперы.
 */

/** Поведение внешнего ключа при удалении строки users. */
type UserFkOnDelete = 'restrict' | 'set null' | 'cascade';

/**
 * Ссылка на пользователя. Пользователи не удаляются физически (archived_at), поэтому
 * для авторства по умолчанию restrict; для «кто изменил» — set null.
 */
export const userRef = (onDelete: UserFkOnDelete = 'restrict') =>
  uuid().references(() => users.id, { onDelete });

/** Кто последним изменил запись; null — система или сид. */
export const updatedBy = () => userRef('set null');

/** id, created_at, updated_at, updated_by — изменяемая сущность без мягкого удаления. */
export const baseColumns = () => ({
  id: primaryId(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  updatedBy: updatedBy(),
});

/** baseColumns + archived_at — справочники и сущности с историей. */
export const archivableColumns = () => ({
  ...baseColumns(),
  archivedAt: archivedAt(),
});

/** id и created_at — неизменяемые записи журналов и истории. */
export const appendOnlyColumns = () => ({
  id: primaryId(),
  createdAt: createdAt(),
});
