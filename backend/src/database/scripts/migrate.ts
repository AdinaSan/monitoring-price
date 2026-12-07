import { Logger } from '@nestjs/common';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadEnv } from '../../config/load-env';
import { MIGRATIONS_FOLDER } from '../database.constants';
import { createDatabase, createPgPool } from '../database.factory';

const logger = new Logger('DbMigrate');

/**
 * Применяет SQL-миграции из папки drizzle/ без drizzle-kit.
 * Для production-образа: `node dist/database/scripts/migrate.js` (см. `db:migrate:prod`).
 */
async function runMigrations(): Promise<void> {
  const pool = createPgPool(loadEnv());
  try {
    await migrate(createDatabase(pool), {
      migrationsFolder: MIGRATIONS_FOLDER,
    });
    logger.log('Migrations applied');
  } finally {
    await pool.end();
  }
}

runMigrations().catch((error: unknown) => {
  logger.error(error);
  process.exitCode = 1;
});
