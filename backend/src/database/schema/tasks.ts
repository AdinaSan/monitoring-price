import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { MarketStatus } from '../../common/enums';
import { timestamptz } from './columns.helpers';
import { INITIAL_ROW_VERSION, sqlText } from './constraints';
import { appendOnlyColumns, baseColumns, userRef } from './entity-columns';
import {
  assignmentKindEnum,
  lockReleaseReasonEnum,
  marketStatusEnum,
} from './enums';
import { regions } from './regions';
import { stores } from './stores';
import { users } from './users';
import { waves } from './waves';

/**
 * Задание — маркет × корзина в волне (ТЗ, раздел 9: task); статус — «статус маркета в волне»
 * (раздел 7). Корзина задаётся волной, поэтому (wave_id, store_id) уникальны — это и есть
 * «один маркет и корзина в волне». Блокировки вынесены в task_locks (там же история визитов).
 * region_id — копия региона маркета на момент генерации: фильтр проверки по региону без join.
 */
export const tasks = pgTable(
  'tasks',
  {
    ...baseColumns(),
    waveId: uuid()
      .notNull()
      .references(() => waves.id, { onDelete: 'restrict' }),
    storeId: uuid()
      .notNull()
      .references(() => stores.id, { onDelete: 'restrict' }),
    regionId: uuid()
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    /** Назначенный оператор (Q-06); null — свободный маркет. */
    operatorId: userRef('set null'),
    assignmentKind: assignmentKindEnum(),
    status: marketStatusEnum().notNull().default(MarketStatus.NotStarted),
    /** Первый раз взят в работу. */
    startedAt: timestamptz(),
    collectedAt: timestamptz(),
    collectedBy: userRef('set null'),
    /** Менеджер передал маркет на утверждение (после этого строки не возвращаются). */
    sentToApprovalAt: timestamptz(),
    sentToApprovalBy: userRef('set null'),
    approvedAt: timestamptz(),
    /** Утверждающий; не может совпадать с проверявшими строки (принцип четырёх глаз). */
    approvedBy: userRef('set null'),
    /** Версия для оптимистической блокировки переходов статуса (409 при гонке). */
    version: integer().notNull().default(INITIAL_ROW_VERSION),
  },
  (t) => [
    unique('tasks_wave_store_uq').on(t.waveId, t.storeId),
    index('tasks_wave_region_status_idx').on(t.waveId, t.regionId, t.status),
    index('tasks_operator_status_idx').on(t.operatorId, t.status),
    index('tasks_store_idx').on(t.storeId),
    check(
      'tasks_approved_chk',
      sql`(${t.status} = ${sqlText(MarketStatus.Approved)}) = (${t.approvedAt} is not null)`,
    ),
    check(
      'tasks_assignment_chk',
      sql`(${t.operatorId} is null) = (${t.assignmentKind} is null)`,
    ),
  ],
);

/**
 * Блокировка маркета за оператором и история визитов (ТЗ, раздел 7, правила 1–2; BE-3.02, BE-3.03).
 * Активная блокировка — released_at is null. Частичные уникальные индексы гарантируют:
 * у задания одна активная блокировка (один оператор на маркет+корзину) и у оператора —
 * одна (второй маркет только после освобождения первого).
 * Таймаут (180 мин) и напоминание (15 мин) — параметры системы; expires_at сдвигается
 * при каждой активности. Внесённые данные при снятии блокировки сохраняются.
 */
export const taskLocks = pgTable(
  'task_locks',
  {
    ...appendOnlyColumns(),
    taskId: uuid()
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    lockedBy: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    lockedAt: timestamptz().notNull().defaultNow(),
    lastActivityAt: timestamptz().notNull().defaultNow(),
    /** Автоосвобождение: last_activity_at + таймаут блокировки. */
    expiresAt: timestamptz().notNull(),
    /** Напоминание перед автоосвобождением отправлено (сбрасывается при активности). */
    reminderSentAt: timestamptz(),
    releasedAt: timestamptz(),
    releaseReason: lockReleaseReasonEnum(),
    /** Сотрудник офиса, снявший блокировку вручную. */
    releasedBy: userRef('set null'),
  },
  (t) => [
    uniqueIndex('task_locks_task_active_uq')
      .on(t.taskId)
      .where(sql`${t.releasedAt} is null`),
    uniqueIndex('task_locks_operator_active_uq')
      .on(t.lockedBy)
      .where(sql`${t.releasedAt} is null`),
    index('task_locks_expires_active_idx')
      .on(t.expiresAt)
      .where(sql`${t.releasedAt} is null`),
    index('task_locks_operator_locked_idx').on(t.lockedBy, t.lockedAt),
    /**
     * Визиты маркета (BE-6.03): последняя блокировка задания (загрузка фото, история),
     * «брал ли оператор этот маркет» (офлайн-синхронизация), маркеты оператора в волне.
     */
    index('task_locks_task_locked_idx').on(t.taskId, t.lockedAt),
    check('task_locks_expires_chk', sql`${t.expiresAt} > ${t.lockedAt}`),
    check(
      'task_locks_release_chk',
      sql`(${t.releasedAt} is null) = (${t.releaseReason} is null)`,
    ),
  ],
);
