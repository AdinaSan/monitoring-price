/** DI-токен клиента Drizzle (`Database`). */
export const DRIZZLE = Symbol('DRIZZLE');

/** DI-токен пула соединений `pg.Pool`. */
export const PG_POOL = Symbol('PG_POOL');

/** Папка SQL-миграций drizzle-kit (относительно папки backend). */
export const MIGRATIONS_FOLDER = 'drizzle';

/** Имя приложения в pg_stat_activity — видно, кто держит соединения. */
export const DB_APPLICATION_NAME = 'price-monitoring-api';

/** Схема БД по умолчанию: колонки в snake_case, ключи в TypeScript — camelCase. */
export const DB_CASING = 'snake_case';
