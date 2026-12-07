import { isRecord } from '../common/utils/is-record';

/** SQLSTATE «нарушение уникальности» PostgreSQL. */
export const PG_UNIQUE_VIOLATION = '23505';

/** Сколько уровней `cause` просматривать: Drizzle оборачивает ошибку драйвера. */
const MAX_CAUSE_DEPTH = 5;

/**
 * Имя нарушенного уникального ограничения или `undefined`, если ошибка другая.
 * Работает и с `pg`, и с PGlite; ищет по цепочке `cause` (DrizzleQueryError → ошибка драйвера).
 * Нужен для гонок, которые не ловит предварительная проверка: два запроса одновременно.
 */
export function uniqueViolationConstraint(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_CAUSE_DEPTH && isRecord(current); depth++) {
    if (
      current.code === PG_UNIQUE_VIOLATION &&
      typeof current.constraint === 'string'
    ) {
      return current.constraint;
    }
    current = current.cause;
  }
  return undefined;
}
