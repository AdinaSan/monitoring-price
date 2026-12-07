import { defineConfig } from 'drizzle-kit';
import { loadEnv } from './src/config/load-env';
import {
  DB_CASING,
  MIGRATIONS_FOLDER,
} from './src/database/database.constants';

const env = loadEnv();

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema/index.ts',
  out: `./${MIGRATIONS_FOLDER}`,
  casing: DB_CASING,
  dbCredentials: { url: env.DATABASE_URL },
  strict: true,
  verbose: true,
});
