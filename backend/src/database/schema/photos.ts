import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, timestamptz } from './columns.helpers';
import { baseColumns, userRef } from './entity-columns';
import { taskRows } from './task-rows';
import { tasks } from './tasks';
import { users } from './users';

/**
 * Фото ценников и полок (ТЗ, разделы 4, 9, 12; BE-4.04). Файл — в хранилище за абстракцией
 * storage (сейчас локально, позже S3), в БД только ключ. Одно фото — к нескольким строкам
 * (row_photos). По сроку хранения (12 мес, параметр) файл удаляется, запись остаётся
 * с file_deleted_at — история и журнал не теряют ссылок.
 */
export const photos = pgTable(
  'photos',
  {
    ...baseColumns(),
    taskId: uuid()
      .notNull()
      .references(() => tasks.id, { onDelete: 'restrict' }),
    operatorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    fileKey: text().notNull().unique('photos_file_key_uq'),
    thumbnailKey: text(),
    mimeType: text().notNull(),
    sizeBytes: integer().notNull(),
    widthPx: integer(),
    heightPx: integer(),
    /** Момент съёмки на телефоне (может быть раньше загрузки при офлайне). */
    takenAt: timestamptz(),
    /** Идентификатор фото на телефоне: повторная офлайн-отправка не создаёт дубль. */
    clientPhotoId: uuid(),
    fileDeletedAt: timestamptz(),
  },
  (t) => [
    index('photos_task_idx').on(t.taskId),
    index('photos_created_idx').on(t.createdAt),
    uniqueIndex('photos_operator_client_uq').on(t.operatorId, t.clientPhotoId),
    check('photos_size_chk', sql`${t.sizeBytes} > 0`),
  ],
);

/** Связь фото и строк, многие ко многим (ТЗ, раздел 9). */
export const rowPhotos = pgTable(
  'row_photos',
  {
    rowId: uuid()
      .notNull()
      .references(() => taskRows.id, { onDelete: 'cascade' }),
    photoId: uuid()
      .notNull()
      .references(() => photos.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    createdBy: userRef('set null'),
  },
  (t) => [
    primaryKey({ columns: [t.rowId, t.photoId] }),
    index('row_photos_photo_idx').on(t.photoId),
  ],
);
