import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { ImportsModule } from '../imports/imports.module';
import { HistoryApplier } from './history-applier';
import { HistoryImportController } from './history-import.controller';
import { HistoryImportService } from './history-import.service';
import { HistoryWavesController } from './history-waves.controller';
import { HistoryWavesRepository } from './history-waves.repository';
import { HistoryWavesService } from './history-waves.service';
import { HistoryTemplateController } from './template/history-template.controller';
import { HistoryTemplateService } from './template/history-template.service';

/** Прошлые волны из Excel (upd.xlsx) для трендов PI (BE-11.04): шаблон, загрузка, список, удаление. */
@Module({
  imports: [ImportsModule, AuditModule],
  controllers: [
    HistoryTemplateController,
    HistoryImportController,
    HistoryWavesController,
  ],
  providers: [
    HistoryImportService,
    HistoryApplier,
    HistoryWavesService,
    HistoryWavesRepository,
    HistoryTemplateService,
  ],
  exports: [HistoryWavesRepository],
})
export class HistoryImportModule {}
