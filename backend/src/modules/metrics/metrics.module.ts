import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { MetricsController } from './metrics.controller';
import { MetricsRepository } from './metrics.repository';
import { MetricsService } from './metrics.service';

/** Справочник метрик и формул (BE-5.16, BE-5.17): правка в админке, расчёт и Excel — BE-5.18. */
@Module({
  imports: [AuditModule],
  controllers: [MetricsController],
  providers: [MetricsRepository, MetricsService],
  exports: [MetricsService],
})
export class MetricsModule {}
