import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type * as schema from './schema';

/** Клиент Drizzle со схемой проекта. Внедряется через `@Inject(DRIZZLE)`. */
export type Database = NodePgDatabase<typeof schema>;

/** Транзакция Drizzle (аргумент колбэка `db.transaction`). */
export type DbTransaction = Parameters<
  Parameters<Database['transaction']>[0]
>[0];

/** Где выполнить запрос: в общем пуле или внутри транзакции. */
export type DbExecutor = Database | DbTransaction;
