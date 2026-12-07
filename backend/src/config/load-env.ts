import { existsSync } from 'node:fs';
import { ENV_FILE_PATH } from './env.constants';
import type { Env } from './env.schema';
import { validateEnv } from './env.validate';

/**
 * Загрузка и валидация env для CLI-скриптов вне Nest (миграции, сид, drizzle-kit).
 * Переменные, уже заданные в окружении процесса, имеют приоритет над .env.
 */
export function loadEnv(): Env {
  if (existsSync(ENV_FILE_PATH)) {
    process.loadEnvFile(ENV_FILE_PATH);
  }
  return validateEnv(process.env);
}
