import { NodeEnv } from '../../../config/env.constants';
import type { SeedContext } from '../seeder.interface';

/**
 * Dev-сидеры нельзя запускать в production: данные из Excel — демонстрационные.
 * Возвращает false и пишет в лог причину, если запуск запрещён.
 */
export function isDevSeedAllowed(
  { env, logger }: SeedContext,
  seederName: string,
): boolean {
  if (env.NODE_ENV === NodeEnv.Production) {
    logger.warn(
      `${seederName}: refused, dev seed data is not loaded when NODE_ENV=production`,
    );
    return false;
  }
  return true;
}
