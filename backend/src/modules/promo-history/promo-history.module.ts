import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../analytics/analytics.module';
import { PromoHistoryController } from './promo-history.controller';
import { PromoHistoryRepository } from './promo-history.repository';
import { PromoHistoryService } from './promo-history.service';

/** История промо конкурентов по SKU (BE-7.03); сервис — и для виджета «Промо конкурентов». */
@Module({
  imports: [AnalyticsModule],
  controllers: [PromoHistoryController],
  providers: [PromoHistoryRepository, PromoHistoryService],
  exports: [PromoHistoryService],
})
export class PromoHistoryModule {}
