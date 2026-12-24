import { Module } from '@nestjs/common';
import { ChainCreator } from './chains/chain-creator';
import { ChainsController } from './chains/chains.controller';
import { ChainsRepository } from './chains/chains.repository';
import { ChainsService } from './chains/chains.service';
import { CitiesController } from './cities/cities.controller';
import { CitiesRepository } from './cities/cities.repository';
import { CitiesService } from './cities/cities.service';
import { CompetitorsController } from './competitors/competitors.controller';
import { CompetitorsRepository } from './competitors/competitors.repository';
import { CompetitorsService } from './competitors/competitors.service';
import { StoreCreator } from './stores/store-creator';
import { StorePairValidator } from './stores/store-pair.validator';
import { StorePairingService } from './stores/store-pairing.service';
import { StoreReferences } from './stores/store-references';
import { StoreRoleKeeper } from './stores/store-role.keeper';
import { StoreRolesRepository } from './stores/store-roles.repository';
import { StoreRoleService } from './stores/store-role.service';
import { StoresController } from './stores/stores.controller';
import { StoresBoundBasketsRepository } from './stores/stores-bound-baskets.repository';
import { StoresRepository } from './stores/stores.repository';
import { StoresService } from './stores/stores.service';

/** Города, сети конкурентов и базары, маркеты конкурентов с парами «наш магазин — маркет» (BE-2.01). */
@Module({
  controllers: [
    CitiesController,
    ChainsController,
    StoresController,
    CompetitorsController,
  ],
  providers: [
    CitiesRepository,
    CitiesService,
    ChainsRepository,
    ChainCreator,
    ChainsService,
    StoresRepository,
    StoresBoundBasketsRepository,
    StorePairValidator,
    StoresService,
    StorePairingService,
    StoreRoleService,
    StoreRolesRepository,
    StoreRoleKeeper,
    StoreReferences,
    StoreCreator,
    CompetitorsRepository,
    CompetitorsService,
  ],
  exports: [StoresService, ChainCreator, StoreCreator, StoreRoleKeeper],
})
export class LocationsModule {}
