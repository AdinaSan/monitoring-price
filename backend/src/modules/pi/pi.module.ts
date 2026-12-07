import { Module } from '@nestjs/common';
import { MetricsModule } from '../metrics/metrics.module';
import { MetricPreviewController } from './metric-preview.controller';
import { PiController } from './pi.controller';
import { PiService } from './pi.service';
import { PiSnapshotsRepository } from './pi-snapshots.repository';
import { PiSourceRepository } from './pi-source.repository';

/** Прайс-индекс (BE-5.07) на формулах справочника метрик (BE-5.18). */
@Module({
  imports: [MetricsModule],
  controllers: [PiController, MetricPreviewController],
  providers: [PiService, PiSourceRepository, PiSnapshotsRepository],
  exports: [PiService, PiSourceRepository],
})
export class PiModule {}
