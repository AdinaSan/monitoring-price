import { Module } from '@nestjs/common';
import { OurStorePricesController } from './our-store-prices.controller';
import { OurStorePricesRepository } from './our-store-prices.repository';
import { OurStorePriceGapsRepository } from './our-store-price-gaps.repository';
import { OurStorePricesService } from './our-store-prices.service';
import { OurStoreCityGuard } from './our-store-city.guard';
import { OurStoresController } from './our-stores.controller';
import { OurStoresRepository } from './our-stores.repository';
import { OurStoresService } from './our-stores.service';

/** Наши магазины Korzinka и их цены для First Price (BE-2.13). */
@Module({
  controllers: [OurStoresController, OurStorePricesController],
  providers: [
    OurStoreCityGuard,
    OurStoresRepository,
    OurStoresService,
    OurStorePricesRepository,
    OurStorePriceGapsRepository,
    OurStorePricesService,
  ],
  exports: [OurStoresService],
})
export class OurStoresModule {}
