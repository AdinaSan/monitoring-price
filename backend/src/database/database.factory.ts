import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import type { Env } from '../config/env.schema';
import { DB_APPLICATION_NAME, DB_CASING } from './database.constants';
import type { Database } from './database.types';
import * as schema from './schema';

type PoolEnv = Pick<
  Env,
  | 'DATABASE_URL'
  | 'DATABASE_POOL_MAX'
  | 'DATABASE_CONNECTION_TIMEOUT_MS'
  | 'DATABASE_IDLE_TIMEOUT_MS'
>;

/**
 * Пул соединений PostgreSQL. Создание пула не открывает соединений —
 * они появляются при первом запросе (важно для openapi:export без БД).
 */
export function createPgPool(env: PoolEnv): Pool {
  return new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    connectionTimeoutMillis: env.DATABASE_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: env.DATABASE_IDLE_TIMEOUT_MS,
    application_name: DB_APPLICATION_NAME,
  });
}

export function createDatabase(pool: Pool): Database {
  return drizzle({ client: pool, schema, casing: DB_CASING });
}
