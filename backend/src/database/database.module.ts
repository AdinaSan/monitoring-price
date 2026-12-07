import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Pool } from 'pg';
import { AppConfigService } from '../config/app-config.service';
import { DRIZZLE, PG_POOL } from './database.constants';
import { createDatabase, createPgPool } from './database.factory';

const IDLE_CLIENT_ERROR_MESSAGE = 'PostgreSQL idle client error';

/**
 * Подключение к PostgreSQL: пул `pg` (токен PG_POOL) и клиент Drizzle (токен DRIZZLE).
 * Пул закрывается при остановке приложения.
 */
@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): Pool =>
        createPgPool({
          DATABASE_URL: config.get('DATABASE_URL'),
          DATABASE_POOL_MAX: config.get('DATABASE_POOL_MAX'),
          DATABASE_CONNECTION_TIMEOUT_MS: config.get(
            'DATABASE_CONNECTION_TIMEOUT_MS',
          ),
          DATABASE_IDLE_TIMEOUT_MS: config.get('DATABASE_IDLE_TIMEOUT_MS'),
        }),
    },
    {
      provide: DRIZZLE,
      inject: [PG_POOL],
      useFactory: createDatabase,
    },
  ],
  exports: [DRIZZLE, PG_POOL],
})
export class DatabaseModule implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseModule.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    // Без обработчика ошибка простаивающего соединения (рестарт БД) роняет процесс.
    this.pool.on('error', (error) => {
      this.logger.error(error, IDLE_CLIENT_ERROR_MESSAGE);
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
