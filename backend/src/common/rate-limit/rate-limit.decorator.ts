import { SetMetadata } from '@nestjs/common';

/** Уровни лимита частоты запросов (BE-6.02). */
export enum RateLimitTier {
  /** Обычные эндпоинты — `RATE_LIMIT_MAX`. */
  Default = 'default',
  /** Вход: подбор пароля и initData — `RATE_LIMIT_AUTH_MAX`. */
  Auth = 'auth',
  /** Внутренний API бота: много событий подряд — `RATE_LIMIT_INTERNAL_MAX`. */
  Internal = 'internal',
}

export const RATE_LIMIT_TIER_KEY = 'rateLimitTier';

/** Уровень лимита для контроллера или метода; без декоратора — `Default`. */
export const RateLimit = (tier: RateLimitTier) =>
  SetMetadata(RATE_LIMIT_TIER_KEY, tier);
