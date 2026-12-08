import { isoOrNull } from '../shared/location-schemas';
import type { BoundBasket } from './dto/bound-basket.dto';
import type { Store } from './dto/store.dto';
import type { BoundBasketRow } from './stores-bound-baskets.repository';
import type { StoreRow } from './stores.repository';

export function toBoundBasket(row: BoundBasketRow): BoundBasket {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    current_wave:
      row.currentWave === null
        ? null
        : {
            id: row.currentWave.id,
            iso_year: row.currentWave.isoYear,
            number: row.currentWave.number,
            status: row.currentWave.status,
            starts_at: row.currentWave.startsAt.toISOString(),
            ends_at: row.currentWave.endsAt.toISOString(),
            task_status: row.currentWave.taskStatus,
          },
  };
}

export const AUDITED_FIELDS = [
  'chain_id',
  'city_id',
  'name',
  'address',
] as const;

export function toStore(row: StoreRow): Store {
  return {
    id: row.id,
    chain_id: row.chainId,
    chain_name: row.chainName,
    kind: row.kind,
    city_id: row.cityId,
    city_name_ru: row.cityNameRu,
    city_name_uz: row.cityNameUz,
    city_name_en: row.cityNameEn,
    region_id: row.regionId,
    region_name_ru: row.regionNameRu,
    region_name_uz: row.regionNameUz,
    region_name_en: row.regionNameEn,
    name: row.name,
    address: row.address,
    our_store:
      row.ourStoreId === null ||
      row.ourStoreCode === null ||
      row.ourStoreName === null
        ? null
        : {
            id: row.ourStoreId,
            code: row.ourStoreCode,
            name: row.ourStoreName,
          },
    role: row.role,
    reserve_mode: row.reserveMode,
    archived_at: isoOrNull(row.archivedAt),
    baskets_count: row.basketsCount,
  };
}

export const auditState = (store: Store) => ({
  chain_id: store.chain_id,
  city_id: store.city_id,
  name: store.name,
  address: store.address,
});
