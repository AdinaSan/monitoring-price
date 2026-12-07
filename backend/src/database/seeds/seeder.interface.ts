import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { Env } from '../../config/env.schema';
import type * as schema from '../schema';

/**
 * Клиент Drizzle для сидеров: любой драйвер PostgreSQL со схемой проекта
 * (node-postgres в `db:seed`, PGlite в тестах миграций).
 */
export type SeedDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

/** Переменные окружения, которые нужны сидерам. */
export type SeedEnv = Pick<
  Env,
  'SEED_SUPERADMIN_EMAIL' | 'SEED_SUPERADMIN_PASSWORD'
> &
  Partial<Pick<Env, 'NODE_ENV'>>;

/** Куда сидер пишет итог; значения секретов сюда не попадают. */
export interface SeedLogger {
  log(message: string): void;
  warn(message: string): void;
}

export interface SeedContext {
  readonly db: SeedDatabase;
  readonly env: SeedEnv;
  readonly logger: SeedLogger;
}

/** Один шаг наполнения БД. Сидеры должны быть идемпотентными (upsert / on conflict do nothing). */
export interface Seeder {
  /** Имя для лога, например `regions`. */
  readonly name: string;
  run(context: SeedContext): Promise<void>;
}
