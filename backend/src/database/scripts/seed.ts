import { Logger } from '@nestjs/common';
import { loadEnv } from '../../config/load-env';
import { createDatabase, createPgPool } from '../database.factory';
import { seedersFor } from '../seeds';

const logger = new Logger('DbSeed');

/** `bun run db:seed` — выполняет сидеры из src/database/seeds по порядку. */
async function seed(): Promise<void> {
  const env = loadEnv();
  const pool = createPgPool(env);
  const db = createDatabase(pool);
  try {
    for (const seeder of seedersFor(env.NODE_ENV)) {
      logger.log(`Running seeder: ${seeder.name}`);
      await seeder.run({ db, env, logger });
    }
    logger.log('Seeding finished');
  } finally {
    await pool.end();
  }
}

seed().catch((error: unknown) => {
  logger.error(error);
  process.exitCode = 1;
});
