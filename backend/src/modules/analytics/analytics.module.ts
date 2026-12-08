import { Module } from '@nestjs/common';
import { WavePeriodsRepository } from './wave-periods.repository';
import { WavePeriodsService } from './wave-periods.service';

/**
 * Общее для аналитики офиса (BE-7.03, BE-7.04): период «последние N недель», цена,
 * наблюдённая в маркете, ссылки на сети и SKU в ответах.
 */
@Module({
  providers: [WavePeriodsRepository, WavePeriodsService],
  exports: [WavePeriodsService],
})
export class AnalyticsModule {}
