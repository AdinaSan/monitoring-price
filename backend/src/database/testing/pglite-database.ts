import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Logger } from 'drizzle-orm/logger';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DB_CASING, MIGRATIONS_FOLDER } from '../database.constants';
import * as schema from '../schema';

/** Путь к папке миграций от этого файла: src/database/testing → backend/drizzle. */
const MIGRATIONS_PATH = resolve(__dirname, '..', '..', '..', MIGRATIONS_FOLDER);

export type TestDatabase = PgliteDatabase<typeof schema>;

export interface MigratedTestDatabase {
  readonly db: TestDatabase;
  readonly client: PGlite;
  close(): Promise<void>;
}

/**
 * PostgreSQL в памяти (PGlite, та же major-версия, что в production) с применёнными
 * миграциями из backend/drizzle — для тестов схемы и сидеров без Docker.
 * `logger` — журнал SQL Drizzle (профилирование запросов, test/perf); миграции он не видит.
 */
export async function createMigratedTestDatabase(
  logger?: Logger,
): Promise<MigratedTestDatabase> {
  const client = new PGlite();
  await migrate(drizzle({ client, schema, casing: DB_CASING }), {
    migrationsFolder: MIGRATIONS_PATH,
  });
  const db = drizzle({ client, schema, casing: DB_CASING, logger });
  return { db, client, close: () => client.close() };
}

/** Коды ошибок PostgreSQL (SQLSTATE), которые проверяют тесты ограничений. */
export enum PgErrorCode {
  UniqueViolation = '23505',
  ForeignKeyViolation = '23503',
  CheckViolation = '23514',
}

/** SQLSTATE из ошибки драйвера; Drizzle оборачивает её в DrizzleQueryError (cause). */
export function pgErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }
  if ('code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return 'cause' in error ? pgErrorCode(error.cause) : undefined;
}

/** Ждёт отказа запроса и возвращает SQLSTATE (undefined — запрос прошёл). */
export async function rejectionCode(
  action: PromiseLike<unknown>,
): Promise<string | undefined> {
  try {
    await action;
    return undefined;
  } catch (error: unknown) {
    return pgErrorCode(error) ?? 'unknown';
  }
}
