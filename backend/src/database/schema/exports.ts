import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  inet,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { ExportStatus, PhotoLinkMode } from '../../common/enums';
import { timestamptz } from './columns.helpers';
import { appendOnlyColumns, baseColumns, userRef } from './entity-columns';
import { exportStatusEnum, photoLinkModeEnum } from './enums';
import { photos } from './photos';

/**
 * Выгрузки xlsx (ТЗ, разделы 5 и 9: export_job; BE-5.10): параметры, статус фоновой задачи,
 * файл, история и «Повторить» при ошибке. `params` — фильтры (волна, регион, маркеты,
 * корзины, колонки); схема валидируется zod в модуле экспорта.
 */
export const exportJobs = pgTable(
  'export_jobs',
  {
    ...baseColumns(),
    params: jsonb().notNull(),
    status: exportStatusEnum().notNull().default(ExportStatus.Queued),
    /** Все маркеты с пометкой «черновик», а не только утверждённые. */
    isDraft: boolean().notNull().default(false),
    photoLinkMode: photoLinkModeEnum()
      .notNull()
      .default(PhotoLinkMode.AdminOnly),
    fileKey: text(),
    errorMessage: text(),
    attempts: integer().notNull().default(0),
    startedAt: timestamptz(),
    finishedAt: timestamptz(),
    createdBy: userRef().notNull(),
    /** Временные ссылки на фото отозваны досрочно (из истории выгрузок). */
    linksRevokedAt: timestamptz(),
    linksRevokedBy: userRef('set null'),
  },
  (t) => [
    index('export_jobs_created_by_created_idx').on(t.createdBy, t.createdAt),
    index('export_jobs_status_idx').on(t.status),
    check('export_jobs_attempts_chk', sql`${t.attempts} >= 0`),
  ],
);

/**
 * Временные ссылки на фото в выгрузке (ТЗ, разделы 5 и 12; BE-5.11): случайный токен
 * (в БД — хеш), срок 30 дней (параметр), только просмотр, отзыв.
 */
export const exportPhotoLinks = pgTable(
  'export_photo_links',
  {
    ...appendOnlyColumns(),
    exportJobId: uuid()
      .notNull()
      .references(() => exportJobs.id, { onDelete: 'cascade' }),
    photoId: uuid()
      .notNull()
      .references(() => photos.id, { onDelete: 'cascade' }),
    tokenHash: text().notNull().unique('export_photo_links_token_hash_uq'),
    expiresAt: timestamptz().notNull(),
    revokedAt: timestamptz(),
  },
  (t) => [
    unique('export_photo_links_job_photo_uq').on(t.exportJobId, t.photoId),
  ],
);

/** Журнал открытий временных ссылок (ТЗ, раздел 12: «каждое открытие пишется в журнал»). */
export const exportPhotoLinkOpens = pgTable(
  'export_photo_link_opens',
  {
    ...appendOnlyColumns(),
    linkId: uuid()
      .notNull()
      .references(() => exportPhotoLinks.id, { onDelete: 'cascade' }),
    ip: inet(),
    userAgent: text(),
  },
  (t) => [index('export_photo_link_opens_link_idx').on(t.linkId, t.createdAt)],
);
