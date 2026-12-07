import { isoOrNull } from '../shared/location-schemas';
import type { Store } from './dto/store.dto';
import type { StoreRow } from './stores.repository';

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
    region_id: row.regionId,
    region_name_ru: row.regionNameRu,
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
