import { ErrorCode } from '../../common/errors/error-code.enum';
import {
  LocationEntity,
  type UniqueRule,
} from '../locations/shared/location-errors';
import { isoOrNull } from '../locations/shared/location-schemas';
import type { OurStore } from './dto/our-store.dto';
import type { OurStoreRow } from './our-stores.repository';

export const AUDITED_FIELDS = ['code', 'name', 'city_id', 'address'] as const;
export const CODE_TAKEN: UniqueRule = {
  constraint: 'our_stores_code_uq',
  code: ErrorCode.LOCATION_NAME_TAKEN,
  details: { entity: LocationEntity.OurStore, field: 'code' },
};

export function toOurStore(row: OurStoreRow): OurStore {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    city_id: row.cityId,
    city_name_ru: row.cityNameRu,
    city_name_uz: row.cityNameUz,
    city_name_en: row.cityNameEn,
    region_id: row.regionId,
    region_name_ru: row.regionNameRu,
    region_name_uz: row.regionNameUz,
    region_name_en: row.regionNameEn,
    address: row.address,
    archived_at: isoOrNull(row.archivedAt),
    paired_stores_count: row.pairedStoresCount,
    prices_count: row.pricesCount,
  };
}

export const auditState = (store: OurStore) => ({
  code: store.code,
  name: store.name,
  city_id: store.city_id,
  address: store.address,
});
