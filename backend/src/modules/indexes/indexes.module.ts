import { Module } from '@nestjs/common';
import { HistoryImportModule } from '../history-import/history-import.module';
import { MetricsModule } from '../metrics/metrics.module';
import { PiModule } from '../pi/pi.module';
import { WaveWeeksModule } from '../wave-weeks/wave-weeks.module';
import { IndexAnalyticsController } from './index-analytics.controller';
import { IndexRowsService } from './index-rows.service';
import { IndexSkusRepository } from './index-skus.repository';
import { IndexTrendsService } from './index-trends.service';
import { IndexWavesRepository } from './index-waves.repository';
import { IndexWeeksService } from './index-weeks.service';
import { IndexesController } from './indexes.controller';
import { IndexesService } from './indexes.service';
import { MarketMedianService } from './market-median.service';

/**
 * Экран «Индексы» (этап 3): PI по конкурентам, корзинам, категориям, КМ, регионам и волнам,
 * тренды и вклад SKU, медиана рынка, отчёты по категориям и КМ (BE-11.01, 11.02, 11.04, 11.05).
 */
@Module({
  imports: [PiModule, MetricsModule, WaveWeeksModule, HistoryImportModule],
  controllers: [IndexesController, IndexAnalyticsController],
  providers: [
    IndexRowsService,
    IndexWeeksService,
    IndexWavesRepository,
    IndexSkusRepository,
    IndexesService,
    IndexTrendsService,
    MarketMedianService,
  ],
})
export class IndexesModule {}
