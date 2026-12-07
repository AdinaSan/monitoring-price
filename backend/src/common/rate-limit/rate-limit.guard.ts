import { Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerStorage,
  type ThrottlerModuleOptions,
  type ThrottlerRequest,
} from '@nestjs/throttler';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
} from '@nestjs/throttler';
import { AppConfigService } from '../../config/app-config.service';
import { RATE_LIMIT_TIER_KEY, RateLimitTier } from './rate-limit.decorator';

/**
 * Лимит частоты по IP (`req.ip` с учётом `TRUST_PROXY_HOPS`): одно окно, предел зависит от уровня
 * `@RateLimit(...)` маршрута. Превышение — 429 `TOO_MANY_REQUESTS` с `Retry-After`.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly config: AppConfigService,
  ) {
    super(options, storage, reflector);
  }

  protected override handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    const tier =
      this.reflector.getAllAndOverride<RateLimitTier | undefined>(
        RATE_LIMIT_TIER_KEY,
        [request.context.getHandler(), request.context.getClass()],
      ) ?? RateLimitTier.Default;
    return super.handleRequest({ ...request, limit: this.limitOf(tier) });
  }

  private limitOf(tier: RateLimitTier): number {
    switch (tier) {
      case RateLimitTier.Auth:
        return this.config.get('RATE_LIMIT_AUTH_MAX');
      case RateLimitTier.Internal:
        return this.config.get('RATE_LIMIT_INTERNAL_MAX');
      case RateLimitTier.Default:
        return this.config.get('RATE_LIMIT_MAX');
    }
  }
}
