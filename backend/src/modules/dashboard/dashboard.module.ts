import { Module } from '@nestjs/common';
import { AppRowsModule } from '../app-rows/app-rows.module';
import { MetricsModule } from '../metrics/metrics.module';
import { PiModule } from '../pi/pi.module';
import { RegionsModule } from '../regions/regions.module';
import { WaveWeeksModule } from '../wave-weeks/wave-weeks.module';
import { DashboardAttentionRepository } from './dashboard-attention.repository';
import { DashboardAttentionService } from './dashboard-attention.service';
import { DashboardMarketsRepository } from './dashboard-markets.repository';
import { DashboardMarketsService } from './dashboard-markets.service';
import { DashboardNowRepository } from './dashboard-now.repository';
import { DashboardNowService } from './dashboard-now.service';
import { DashboardProgressRepository } from './dashboard-progress.repository';
import { DashboardSummaryService } from './dashboard-summary.service';
import { DashboardController } from './dashboard.controller';
import { PriceCoverageService } from './price-coverage.service';

/**
 * Дашборд офиса (BE-5.09): ход волны, покрытие, матрица, «Требуют внимания», «Сейчас в маркетах».
 * «Снять блокировку» — `POST /admin/tasks/{id}/unlock` в модуле locks.
 */
@Module({
  imports: [
    WaveWeeksModule,
    MetricsModule,
    PiModule,
    RegionsModule,
    AppRowsModule,
  ],
  controllers: [DashboardController],
  providers: [
    DashboardProgressRepository,
    DashboardMarketsRepository,
    DashboardAttentionRepository,
    DashboardNowRepository,
    DashboardSummaryService,
    DashboardMarketsService,
    DashboardAttentionService,
    DashboardNowService,
    PriceCoverageService,
  ],
})
export class DashboardModule {}
