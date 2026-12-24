import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { SkuBulkService } from './sku-bulk.service';
import { SkuSetsController } from './sku-sets.controller';
import { SkuSetsRepository } from './sku-sets.repository';
import { SkuSetsService } from './sku-sets.service';
import { SkusController } from './skus.controller';
import { SkusRepository } from './skus.repository';
import { SkusService } from './skus.service';

/**
 * Справочник SKU (BE-2.03). `SkuBulkService` экспортируется для загрузки xlsx (BE-2.04)
 * и синхронизации с SAP (этап 2).
 */
@Module({
  imports: [CategoriesModule],
  // Наборы — раньше карточки: `skus/sets` не должен попасть в `skus/:id`.
  controllers: [SkuSetsController, SkusController],
  providers: [
    SkusRepository,
    SkusService,
    SkuBulkService,
    SkuSetsRepository,
    SkuSetsService,
  ],
  exports: [SkusService, SkuBulkService, SkusRepository, SkuSetsService],
})
export class SkusModule {}
