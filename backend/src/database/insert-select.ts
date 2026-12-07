import { type SQL, sql, type SQLWrapper } from 'drizzle-orm';
import { CasingCache } from 'drizzle-orm/casing';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { DB_CASING } from './database.constants';

const casing = new CasingCache(DB_CASING);
const COLUMN_SEPARATOR = sql.raw(', ');

/**
 * `INSERT INTO table (columns) SELECT …` для массовой генерации (задания, строки, конкуренты
 * волны): данные не проходят через приложение. Встроенный `insert().select()` Drizzle требует
 * перечислить все колонки таблицы, поэтому список колонок задаётся явно. Порядок полей в
 * `select` должен совпадать с `columns`; имена колонок — по тому же правилу casing, что у БД.
 */
export function insertSelect(
  table: PgTable,
  columns: readonly PgColumn[],
  select: SQLWrapper,
): SQL {
  const names = columns.map((column) =>
    sql.identifier(casing.getColumnCasing(column)),
  );
  return sql`insert into ${table} (${sql.join(names, COLUMN_SEPARATOR)}) ${select}`;
}
