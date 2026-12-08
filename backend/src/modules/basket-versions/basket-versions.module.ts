import { Module } from '@nestjs/common';
import { BasketsModule } from '../baskets/baskets.module';
import { ImportsModule } from '../imports/imports.module';
import { SkusModule } from '../skus/skus.module';
import { BasketVersionWriterRepository } from './basket-version-writer.repository';
import { BasketVersionsController } from './basket-versions.controller';
import { OurStorePricesWriter } from './our-store-prices.writer';
import { RegionPricesImportController } from './import/region-prices-import.controller';
import { RegionPricesImportService } from './import/region-prices-import.service';
import { BasketVersionsRepository } from './basket-versions.repository';
import { BasketVersionsService } from './basket-versions.service';
import { BasketVersionApplier } from './import/basket-version-applier';
import { BasketVersionImportService } from './import/basket-version-import.service';
import { BasketVersionImportsController } from './import/basket-version-imports.controller';
import { BasketImportTemplateController } from './import/basket-import-template.controller';
import { BasketImportTemplateService } from './import/basket-import-template.service';

/**
 * Версии корзины (BE-2.05): загрузка xlsx с проверкой и сравнением, применение,
 * история, состав и сравнение версий. Волны читают активную версию при создании (модуль waves).
 */
@Module({
  imports: [ImportsModule, BasketsModule, SkusModule],
  controllers: [
    BasketImportTemplateController,
    BasketVersionsController,
    BasketVersionImportsController,
    RegionPricesImportController,
  ],
  providers: [
    BasketVersionsRepository,
    BasketVersionWriterRepository,
    BasketVersionsService,
    BasketVersionImportService,
    BasketVersionApplier,
    OurStorePricesWriter,
    RegionPricesImportService,
    BasketImportTemplateService,
  ],
})
export class BasketVersionsModule {}
