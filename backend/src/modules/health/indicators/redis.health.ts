import { Inject, Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../redis/redis.constants';

/** Проверка Redis: команда PING с таймаутом. */
@Injectable()
export class RedisHealthIndicator {
  constructor(
    private readonly healthIndicator: HealthIndicatorService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  check<const TKey extends string>(key: TKey, timeoutMs: number) {
    return this.healthIndicator
      .check(key)
      .attempt(() => this.redis.ping())
      .withTimeout(timeoutMs);
  }
}
