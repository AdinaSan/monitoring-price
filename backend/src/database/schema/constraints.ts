import { type SQL, sql } from 'drizzle-orm';

/*
 * Константы ограничений схемы, общие для CHECK в БД и для валидации в коде (zod).
 * В DDL значения вставляются литералами: параметры в CREATE TABLE не поддерживаются.
 */

/** Телефон в формате E.164: `+998901234567`. Нормализация — до записи в БД. */
export const E164_PHONE_PATTERN = '^\\+[1-9][0-9]{7,14}$';

/** Время суток `HH:MM` (параметры расписания уведомлений). */
export const TIME_OF_DAY_PATTERN = '^([01][0-9]|2[0-3]):[0-5][0-9]$';

/** Префикс кода SKU, добавленного вручную (ТЗ, раздел 5: «код M-…»). */
export const MANUAL_SKU_CODE_PREFIX = 'M-';

/** Дни недели ISO 8601: 1 — понедельник, 7 — воскресенье. */
export const ISO_WEEKDAY = { min: 1, max: 7 } as const;

/** Номер недели ISO 8601 (номер волны, Q-07). */
export const ISO_WEEK = { min: 1, max: 53 } as const;

/** Проценты: скидка промо, пороги. */
export const PERCENT = { min: 0, max: 100 } as const;

/** Начальное значение счётчика версий для оптимистической блокировки. */
export const INITIAL_ROW_VERSION = 1;

/** Строковый литерал SQL с экранированием кавычек — для CHECK и индексов. */
export function sqlText(value: string): SQL {
  return sql.raw(`'${value.replaceAll("'", "''")}'`);
}

/** Числовой литерал SQL — для CHECK. */
export function sqlNumber(value: number): SQL {
  return sql.raw(String(value));
}
