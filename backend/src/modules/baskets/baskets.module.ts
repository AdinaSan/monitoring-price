import { Module } from '@nestjs/common';
import { BasketLinksController } from './basket-links.controller';
import { BasketLinksRepository } from './basket-links.repository';
import { BasketLinksService } from './basket-links.service';
import { BasketScheduleService } from './basket-schedule.service';
import { BasketsController } from './baskets.controller';
import { BasketsRepository } from './baskets.repository';
import { BasketsService } from './baskets.service';
import { RegionStoresController } from './region-stores/region-stores.controller';
import { RegionStoresRepository } from './region-stores/region-stores.repository';
import { RegionStoresService } from './region-stores/region-stores.service';

/**
 * Корзины в админке (BE-2.06): CRUD и архив, расписание волн, конкуренты, привязка к маркетам, опорные магазины Korzinka по регионам (BE-2.17).
 * Версии корзины и импорт xlsx — BE-2.05. Волны по корзине — модуль waves.
 */
@Module({
  controllers: [
    BasketsController,
    BasketLinksController,
    RegionStoresController,
  ],
  providers: [
    BasketsRepository,
    BasketsService,
    BasketScheduleService,
    BasketLinksRepository,
    BasketLinksService,
    RegionStoresRepository,
    RegionStoresService,
  ],
  exports: [BasketsService],
})
export class BasketsModule {}
