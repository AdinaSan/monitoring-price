import { Injectable } from '@nestjs/common';
import type { AdminPrincipal } from '../../access/admin-principal';
import {
  archivedError,
  LocationEntity,
  notFound,
} from '../shared/location-errors';
import { StorePairValidator } from './store-pair.validator';
import { StoresRepository } from './stores.repository';

/** Проверки ссылок маркета: сеть и город действуют, город в зоне видимости, пара в том же регионе. */
@Injectable()
export class StoreReferences {
  constructor(
    private readonly repository: StoresRepository,
    private readonly pairs: StorePairValidator,
  ) {}

  async requireActiveChain(chainId: string): Promise<void> {
    const chain = await this.repository.findChain(chainId);
    if (!chain) {
      throw notFound();
    }
    if (chain.archivedAt !== null) {
      throw archivedError(LocationEntity.Chain, chainId);
    }
  }

  /** Возвращает регион города; город должен быть в зоне видимости и действовать. */
  async requireActiveCity(
    cityId: string,
    admin: AdminPrincipal,
  ): Promise<string> {
    const city = await this.repository.findCity(cityId);
    if (!city) {
      throw notFound();
    }
    admin.regionScope.assertRegion(city.regionId);
    if (city.archivedAt !== null) {
      throw archivedError(LocationEntity.City, cityId);
    }
    return city.regionId;
  }

  /** Город и пара нового маркета; возвращает регион. */
  async requirePlace(
    place: { cityId: string; ourStoreId: string | null },
    admin: AdminPrincipal,
  ): Promise<string> {
    const regionId = await this.requireActiveCity(place.cityId, admin);
    if (place.ourStoreId !== null) {
      await this.pairs.assertPairable(regionId, place.ourStoreId);
    }
    return regionId;
  }
}
