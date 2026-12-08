import { resolve } from 'node:path';
import type { Logger } from 'drizzle-orm/logger';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';
import {
  DB_CASING,
  MIGRATIONS_FOLDER,
} from '../../src/database/database.constants';
import * as schema from '../../src/database/schema';
import type { MigratedTestDatabase } from '../../src/database/testing/pglite-database';

const MIGRATIONS_PATH = resolve(__dirname, '..', '..', MIGRATIONS_FOLDER);
/** Базу с таким окончанием имени профилировщик очищает целиком — защита от чужой базы. */
const PERF_DATABASE_SUFFIX = '_perf';
/** Соединений приложения: как `DATABASE_POOL_MAX` на сервере (docker/.env.prod.example). */
const POOL_MAX = 10;

/**
 * Настоящий PostgreSQL для профилирования (CMN-6.05): параллельные запросы, блокировки строк и
 * планировщик как на сервере, чего PGlite (одно соединение) не показывает. Схема `public`
 * пересоздаётся и мигрируется заново, поэтому имя базы обязано оканчиваться на `_perf`.
 */
export async function createPostgresTestDatabase(
  url: string,
  logger?: Logger,
): Promise<MigratedTestDatabase> {
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!name.endsWith(PERF_DATABASE_SUFFIX)) {
    throw new Error(
      `PERF_DATABASE_URL: база «${name}» будет очищена — её имя должно оканчиваться на ${PERF_DATABASE_SUFFIX}`,
    );
  }
  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query(
    'drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;',
  );
  const pool = new Pool({ connectionString: url, max: POOL_MAX });
  await migrate(drizzle({ client: pool, schema, casing: DB_CASING }), {
    migrationsFolder: MIGRATIONS_PATH,
  });
  return {
    db: drizzle({ client: pool, schema, casing: DB_CASING, logger }),
    client: {
      query: async (text: string, params?: unknown[]) => ({
        rows: (await client.query(text, params)).rows,
      }),
      exec: (text: string) => client.query(text),
    },
    close: async () => {
      await client.end();
      await pool.end();
    },
  };
}
