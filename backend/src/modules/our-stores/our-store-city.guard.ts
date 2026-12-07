import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  archivedError,
  LocationEntity,
  notFound,
} from '../locations/shared/location-errors';
import { OurStoresRepository } from './our-stores.repository';

/** Проверки города нашего магазина: действует, в зоне видимости, не ломает пары. */
@Injectable()
export class OurStoreCityGuard {
  constructor(private readonly repository: OurStoresRepository) {}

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

  /** Новый город должен оставаться в регионе всех парных маркетов (пара — внутри региона). */
  async assertCityFitsPairs(
    id: string,
    cityId: string,
    admin: AdminPrincipal,
  ): Promise<void> {
    const regionId = await this.requireActiveCity(cityId, admin);
    const mismatched = (await this.repository.pairedStores(id)).filter(
      (store) => store.regionId !== regionId,
    );
    if (mismatched.length > 0) {
      throw new DomainException(ErrorCode.STORE_PAIR_REGION_MISMATCH, {
        our_store_id: id,
        store_ids: mismatched.map((store) => store.id),
      });
    }
  }
}
