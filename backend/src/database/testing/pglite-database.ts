import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Logger } from 'drizzle-orm/logger';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DB_CASING, MIGRATIONS_FOLDER } from '../database.constants';
import * as schema from '../schema';

/** Путь к папке миграций от этого файла: src/database/testing → backend/drizzle. */
const MIGRATIONS_PATH = resolve(__dirname, '..', '..', '..', MIGRATIONS_FOLDER);

/** База тестов: PGlite в памяти или настоящий PostgreSQL (профилирование, `test/perf`). */
export type TestDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

/** Прямой SQL к той же базе (одно соединение): `query` — строки без типа (разбирает вызывающий), `exec` — без результата. */
export interface TestSqlClient {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  exec(text: string): Promise<unknown>;
}

export interface MigratedTestDatabase {
  readonly db: TestDatabase;
  readonly client: TestSqlClient;
  close(): Promise<void>;
}

/** PGlite-вариант: клиент — сам PGlite (тесты схемы читают его напрямую). */
export interface PgliteTestDatabase extends MigratedTestDatabase {
  readonly client: PGlite;
}

/**
 * PostgreSQL в памяти (PGlite, та же major-версия, что в production) с применёнными
 * миграциями из backend/drizzle — для тестов схемы и сидеров без Docker.
 * `logger` — журнал SQL Drizzle (профилирование запросов, test/perf); миграции он не видит.
 */
export async function createMigratedTestDatabase(
  logger?: Logger,
): Promise<PgliteTestDatabase> {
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
