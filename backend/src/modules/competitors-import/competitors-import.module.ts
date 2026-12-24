import { Module } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { LocationsModule } from '../locations/locations.module';
import { CompetitorsImportApplier } from './competitors-import.applier';
import { CompetitorsImportController } from './competitors-import.controller';
import { CompetitorsImportRepository } from './competitors-import.repository';
import { CompetitorsImportService } from './competitors-import.service';
import { CompetitorsTemplateService } from './template/competitors-template.service';

/** Загрузка конкурентов и маркетов из xlsx (Q-61): шаблон, проверка, отчёт, применение. */
@Module({
  imports: [ImportsModule, LocationsModule],
  controllers: [CompetitorsImportController],
  providers: [
    CompetitorsImportRepository,
    CompetitorsImportApplier,
    CompetitorsImportService,
    CompetitorsTemplateService,
  ],
})
export class CompetitorsImportModule {}
