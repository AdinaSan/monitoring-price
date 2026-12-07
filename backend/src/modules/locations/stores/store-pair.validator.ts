import { Injectable } from '@nestjs/common';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  archivedError,
  LocationEntity,
  notFound,
} from '../shared/location-errors';
import { StoresRepository } from './stores.repository';

/**
 * Правила пары «наш магазин — маркет конкурента» (Q-18, BE-2.13):
 * наш магазин существует и действует, и находится в том же регионе, что маркет
 * (регион обоих — через город). К одному нашему магазину можно привязать несколько маркетов
 * (сеть и базар), у маркета не больше одного парного магазина.
 */
@Injectable()
export class StorePairValidator {
  constructor(private readonly repository: StoresRepository) {}

  async assertPairable(
    storeRegionId: string,
    ourStoreId: string,
  ): Promise<void> {
    const ourStore = await this.repository.findOurStore(ourStoreId);
    if (!ourStore) {
      throw notFound();
    }
    if (ourStore.archivedAt !== null) {
      throw archivedError(LocationEntity.OurStore, ourStoreId);
    }
    if (ourStore.regionId !== storeRegionId) {
      throw new DomainException(ErrorCode.STORE_PAIR_REGION_MISMATCH, {
        our_store_id: ourStoreId,
        store_region_id: storeRegionId,
        our_store_region_id: ourStore.regionId,
      });
    }
  }
}
