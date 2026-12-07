import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { SkuBulkService } from './sku-bulk.service';
import { SkusController } from './skus.controller';
import { SkusRepository } from './skus.repository';
import { SkusService } from './skus.service';

/**
 * Справочник SKU (BE-2.03). `SkuBulkService` экспортируется для загрузки xlsx (BE-2.04)
 * и синхронизации с SAP (этап 2).
 */
@Module({
  imports: [CategoriesModule],
  controllers: [SkusController],
  providers: [SkusRepository, SkusService, SkuBulkService],
  exports: [SkusService, SkuBulkService, SkusRepository],
})
export class SkusModule {}
