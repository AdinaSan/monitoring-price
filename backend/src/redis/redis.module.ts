import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppConfigService } from '../config/app-config.service';
import { REDIS_CLIENT } from './redis.constants';
import { createRedisClient } from './redis.factory';

/** Статус ioredis «соединение установлено»: только тогда закрываемся мягко через QUIT. */
const READY_STATUS = 'ready';
const CONNECTION_ERROR_LOG_MESSAGE = 'Redis connection error, reconnecting';

/**
 * Общий клиент Redis (токен REDIS_CLIENT).
 * Недоступность Redis не мешает старту: клиент переподключается сам,
 * а /api/v1/health/ready показывает состояние.
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): Redis =>
        createRedisClient(config.get('REDIS_URL')),
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(RedisModule.name);
  private errorReported = false;

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {
    // Пишем в лог только первую ошибку серии, чтобы не засорять лог при каждом переподключении.
    this.client.on('error', (error: Error) => {
      if (!this.errorReported) {
        this.errorReported = true;
        this.logger.warn(error, CONNECTION_ERROR_LOG_MESSAGE);
      }
    });
    this.client.on('ready', () => {
      this.errorReported = false;
      this.logger.log('Redis connection ready');
    });
  }

  onApplicationBootstrap(): void {
    this.client.connect().catch(() => {
      // Ошибка уже записана обработчиком 'error'; ioredis продолжит переподключаться.
    });
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.client.status !== READY_STATUS) {
      this.client.disconnect();
      return;
    }
    await this.client.quit();
  }
}
