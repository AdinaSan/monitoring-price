import { Module } from '@nestjs/common';
import { BasketCompositionModule } from '../basket-composition/basket-composition.module';
import { BasketSetupController } from './setup/basket-setup.controller';
import { BasketSetupService } from './setup/basket-setup.service';
import { TasksModule } from '../tasks/tasks.module';
import { BasketCreationService } from './basket-creation.service';
import { BasketLinksController } from './basket-links.controller';
import { BasketLinksRepository } from './basket-links.repository';
import { BasketLinksService } from './basket-links.service';
import { BasketOperatorsController } from './basket-operators/basket-operators.controller';
import { BasketOperatorsRepository } from './basket-operators/basket-operators.repository';
import { BasketOperatorsService } from './basket-operators/basket-operators.service';
import { BasketScheduleService } from './basket-schedule.service';
import { BasketsController } from './baskets.controller';
import { BasketsRepository } from './baskets.repository';
import { BasketsService } from './baskets.service';
import { RegionStoresController } from './region-stores/region-stores.controller';
import { RegionStoresRepository } from './region-stores/region-stores.repository';
import { RegionStoresService } from './region-stores/region-stores.service';

/**
 * Корзины в админке (BE-2.06): CRUD и архив, расписание волн, операторы, конкуренты, привязка к маркетам, опорные магазины Korzinka по регионам (BE-2.17).
 * Версии корзины и импорт xlsx — BE-2.05. Волны по корзине — модуль waves.
 */
@Module({
  imports: [TasksModule, BasketCompositionModule],
  controllers: [
    BasketsController,
    BasketLinksController,
    BasketOperatorsController,
    RegionStoresController,
    BasketSetupController,
  ],
  providers: [
    BasketsRepository,
    BasketsService,
    BasketScheduleService,
    BasketCreationService,
    BasketOperatorsRepository,
    BasketOperatorsService,
    BasketLinksRepository,
    BasketLinksService,
    RegionStoresRepository,
    RegionStoresService,
    BasketSetupService,
  ],
  exports: [BasketsService],
})
export class BasketsModule {}
