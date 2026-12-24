import { Module } from '@nestjs/common';
import { MetricsModule } from '../metrics/metrics.module';
import { OfficeMailModule } from '../office-mail/office-mail.module';
import { ParametersModule } from '../parameters/parameters.module';
import { PhotosModule } from '../photos/photos.module';
import { PiModule } from '../pi/pi.module';
import { ExportBuilder } from './export-builder.service';
import { ExportDataRepository } from './export-data.repository';
import { ExportJobsRepository } from './export-jobs.repository';
import { ExportReadinessRepository } from './export-readiness.repository';
import { ExportReadinessService } from './export-readiness.service';
import { ExportProcessor } from './export.processor';
import { ExportsController } from './exports.controller';
import { ExportsService } from './exports.service';
import { ExportPhotoLinksService } from './photo-links/export-photo-links.service';
import {
  AdminPhotoFileController,
  PublicPhotoLinkController,
} from './photo-links/photo-files.controllers';
import { WorkbookWriter } from './xlsx/workbook-writer';

/** Выгрузки xlsx по шаблону `upd.xlsx` (BE-5.10) и ссылки на фото в них (BE-5.11). */
@Module({
  imports: [
    MetricsModule,
    PiModule,
    PhotosModule,
    ParametersModule,
    OfficeMailModule,
  ],
  controllers: [
    ExportsController,
    AdminPhotoFileController,
    PublicPhotoLinkController,
  ],
  providers: [
    ExportBuilder,
    ExportDataRepository,
    ExportJobsRepository,
    ExportProcessor,
    ExportReadinessRepository,
    ExportReadinessService,
    ExportsService,
    ExportPhotoLinksService,
    WorkbookWriter,
  ],
  exports: [ExportProcessor],
})
export class ExportsModule {}
