import { Redis } from 'ioredis';
import {
  REDIS_CONNECTION_NAME,
  REDIS_MAX_RETRIES_PER_REQUEST,
  REDIS_RETRY_MAX_DELAY_MS,
  REDIS_RETRY_STEP_MS,
} from './redis.constants';

/**
 * Клиент Redis с ленивым подключением: соединение открывается на старте приложения
 * (RedisModule.onApplicationBootstrap), а не при создании — openapi:export работает без Redis.
 */
export function createRedisClient(url: string): Redis {
  return new Redis(url, {
    lazyConnect: true,
    connectionName: REDIS_CONNECTION_NAME,
    maxRetriesPerRequest: REDIS_MAX_RETRIES_PER_REQUEST,
    retryStrategy: (attempt) =>
      Math.min(attempt * REDIS_RETRY_STEP_MS, REDIS_RETRY_MAX_DELAY_MS),
  });
}
