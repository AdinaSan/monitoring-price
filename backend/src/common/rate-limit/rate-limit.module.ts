import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppConfigService } from '../../config/app-config.service';
import { RateLimitGuard } from './rate-limit.guard';

/** Имя единственного окна лимита (предел выбирает `RateLimitGuard` по уровню маршрута). */
const THROTTLER_NAME = 'default';

/** Лимиты частоты запросов (BE-6.02): окно и пределы — из env; хранилище в памяти процесса. */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        throttlers: [
          {
            name: THROTTLER_NAME,
            ttl: config.get('RATE_LIMIT_WINDOW_MS'),
            limit: config.get('RATE_LIMIT_MAX'),
          },
        ],
        skipIf: () => !config.get('RATE_LIMIT_ENABLED'),
      }),
    }),
  ],
  providers: [RateLimitGuard],
  exports: [RateLimitGuard],
})
export class RateLimitModule {}
