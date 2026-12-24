import { Module } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { OurStoresModule } from '../our-stores/our-stores.module';
import { SkusModule } from '../skus/skus.module';
import { SkuPricingApplier } from './import/sku-pricing-applier';
import { SkuPricingImportController } from './import/sku-pricing-import.controller';
import { SkuPricingImportService } from './import/sku-pricing-import.service';
import { SkuPricingTemplateService } from './import/sku-pricing-template.service';
import { SkuPricingStatusService } from './sku-pricing-status.service';
import { SkuPricingController } from './sku-pricing.controller';
import { SkuSalesRepository } from './sku-sales.repository';
import { SkuSalesService } from './sku-sales.service';
import { SkuStorePricesController } from './sku-store-prices.controller';
import { SkuStorePricesRepository } from './sku-store-prices.repository';
import { SkuStorePricesService } from './sku-store-prices.service';

/**
 * Цены SKU в наших магазинах и продажи SKU по сети — одни на все корзины (Q-61): загрузка файла
 * «Цены и продажи», просмотр и ручная правка. Корзины читают эти таблицы на старте сбора.
 */
@Module({
  imports: [ImportsModule, OurStoresModule, SkusModule],
  controllers: [
    SkuPricingImportController,
    SkuPricingController,
    SkuStorePricesController,
  ],
  providers: [
    SkuStorePricesRepository,
    SkuStorePricesService,
    SkuSalesRepository,
    SkuSalesService,
    SkuPricingStatusService,
    SkuPricingImportService,
    SkuPricingApplier,
    SkuPricingTemplateService,
  ],
})
export class SkuPricingModule {}
