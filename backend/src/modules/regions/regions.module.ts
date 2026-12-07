import { Module } from '@nestjs/common';
import { RegionsAdminController } from './regions-admin.controller';
import { RegionsAdminRepository } from './regions-admin.repository';
import { RegionsAdminService } from './regions-admin.service';
import { RegionsController } from './regions.controller';
import { RegionsRepository } from './regions.repository';
import { RegionsService } from './regions.service';

/** Регионы: чтение с учётом зоны видимости и справочник для настроек (BE-2.01). */
@Module({
  controllers: [RegionsController, RegionsAdminController],
  providers: [
    RegionsRepository,
    RegionsService,
    RegionsAdminRepository,
    RegionsAdminService,
  ],
  exports: [RegionsService],
})
export class RegionsModule {}
