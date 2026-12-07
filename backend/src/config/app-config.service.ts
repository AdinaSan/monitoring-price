import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NodeEnv } from './env.constants';
import type { Env } from './env.schema';

/**
 * Типизированный доступ к провалидированной конфигурации.
 * Используйте его вместо `process.env` и «сырого» ConfigService.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true });
  }

  get isProduction(): boolean {
    return this.get('NODE_ENV') === NodeEnv.Production;
  }

  get isDevelopment(): boolean {
    return this.get('NODE_ENV') === NodeEnv.Development;
  }
}
