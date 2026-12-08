import { Module } from '@nestjs/common';
import { ChainsController } from './chains/chains.controller';
import { ChainsRepository } from './chains/chains.repository';
import { ChainsService } from './chains/chains.service';
import { CitiesController } from './cities/cities.controller';
import { CitiesRepository } from './cities/cities.repository';
import { CitiesService } from './cities/cities.service';
import { StorePairValidator } from './stores/store-pair.validator';
import { StorePairingService } from './stores/store-pairing.service';
import { StoreRoleService } from './stores/store-role.service';
import { StoresController } from './stores/stores.controller';
import { StoresBoundBasketsRepository } from './stores/stores-bound-baskets.repository';
import { StoresRepository } from './stores/stores.repository';
import { StoresService } from './stores/stores.service';

/** Города, сети конкурентов и базары, маркеты конкурентов с парами «наш магазин — маркет» (BE-2.01). */
@Module({
  controllers: [CitiesController, ChainsController, StoresController],
  providers: [
    CitiesRepository,
    CitiesService,
    ChainsRepository,
    ChainsService,
    StoresRepository,
    StoresBoundBasketsRepository,
    StorePairValidator,
    StoresService,
    StorePairingService,
    StoreRoleService,
  ],
  exports: [StoresService],
})
export class LocationsModule {}
