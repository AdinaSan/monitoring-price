import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { ImportKind, ImportStatus } from '../../common/enums';
import { timestamptz } from './columns.helpers';
import { sqlText } from './constraints';
import { baseColumns, userRef } from './entity-columns';
import { importKindEnum, importRowActionEnum, importStatusEnum } from './enums';
import { basketVersions } from './basket-versions';
import { baskets } from './baskets';

/**
 * Сессия загрузки xlsx (BE-2.04, BE-2.05): файл разобран и проверен, отчёт по строкам ждёт
 * решения «Применить» или «Отмена». Сам файл не хранится — только разобранные значения.
 * `summary` — счётчики и сопоставление колонок, `details` — данные вида загрузки
 * (для корзины: период продаж, valid_from, сравнение с активной версией), `result` — итог
 * применения. Схемы jsonb валидируются zod в модуле imports. Строки отчёта удаляются по сроку.
 */
export const importSessions = pgTable(
  'import_sessions',
  {
    ...baseColumns(),
    kind: importKindEnum().notNull(),
    status: importStatusEnum().notNull().default(ImportStatus.Draft),
    /** Корзина, в которую загружается версия; только для `basket_version`. */
    basketId: uuid().references(() => baskets.id, { onDelete: 'cascade' }),
    /** Активная версия корзины в момент проверки: с ней сравнивали; сменилась — отчёт устарел. */
    baseVersionId: uuid().references(() => basketVersions.id, {
      onDelete: 'set null',
    }),
    fileName: text().notNull(),
    /** Размер файла, байт. */
    fileSize: integer().notNull(),
    sheetName: text().notNull(),
    summary: jsonb().notNull(),
    details: jsonb(),
    result: jsonb(),
    /** Версия корзины, созданная применением. */
    resultVersionId: uuid().references(() => basketVersions.id, {
      onDelete: 'set null',
    }),
    createdBy: userRef().notNull(),
    expiresAt: timestamptz().notNull(),
    appliedAt: timestamptz(),
    appliedBy: userRef('set null'),
    discardedAt: timestamptz(),
  },
  (t) => [
    index('import_sessions_kind_created_idx').on(t.kind, t.createdAt),
    index('import_sessions_basket_idx').on(t.basketId),
    index('import_sessions_expires_idx').on(t.expiresAt),
    index('import_sessions_result_version_idx').on(t.resultVersionId),
    check(
      'import_sessions_basket_chk',
      sql`(${t.kind} = ${sqlText(ImportKind.BasketVersion)}) = (${t.basketId} is not null)`,
    ),
    check('import_sessions_file_size_chk', sql`${t.fileSize} >= 0`),
  ],
);

/**
 * Строка отчёта загрузки: номер строки Excel, ключ (код SAP), разобранные значения,
 * ошибки и предупреждения по колонкам. Значения нужны для применения без повторного чтения файла.
 */
export const importSessionRows = pgTable(
  'import_session_rows',
  {
    sessionId: uuid()
      .notNull()
      .references(() => importSessions.id, { onDelete: 'cascade' }),
    /** Номер строки на листе Excel (с 1, как видит пользователь). */
    rowNumber: integer().notNull(),
    /** Код SAP строки; null — ячейка пуста. */
    key: text(),
    action: importRowActionEnum().notNull(),
    hasErrors: boolean().notNull(),
    hasWarnings: boolean().notNull(),
    values: jsonb().notNull(),
    issues: jsonb().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.sessionId, t.rowNumber] }),
    index('import_session_rows_errors_idx')
      .on(t.sessionId, t.rowNumber)
      .where(sql`${t.hasErrors}`),
    index('import_session_rows_warnings_idx')
      .on(t.sessionId, t.rowNumber)
      .where(sql`${t.hasWarnings}`),
    check('import_session_rows_row_number_chk', sql`${t.rowNumber} > 0`),
  ],
);
