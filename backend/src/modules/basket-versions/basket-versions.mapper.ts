import type {
  BasketVersion,
  BasketVersionItem,
} from './dto/basket-version.dto';
import type { BasketVersionRef } from './dto/version-comparison.dto';
import type {
  VersionItemRecord,
  VersionRecord,
  VersionRow,
} from './basket-versions.repository';

export function toVersionRef(row: VersionRow): BasketVersionRef {
  return { id: row.id, version: row.version, status: row.status };
}

const userRef = (id: string | null, name: string | null) =>
  id === null || name === null ? null : { id, full_name: name };

export function toBasketVersion(record: VersionRecord): BasketVersion {
  const { version } = record;
  return {
    id: version.id,
    basket_id: version.basketId,
    version: version.version,
    status: version.status,
    valid_from: version.validFrom,
    sales_period_from: version.salesPeriodFrom,
    sales_period_to: version.salesPeriodTo,
    items_count: record.itemsCount,
    sales_volume_total: record.salesVolumeTotal,
    source_file_name: record.sourceFileName,
    import_id: record.importId,
    created_at: version.createdAt.toISOString(),
    created_by: userRef(version.createdBy, record.createdByName),
    activated_at: version.activatedAt?.toISOString() ?? null,
    activated_by: userRef(version.activatedBy, record.activatedByName),
  };
}

export function toVersionItem(item: VersionItemRecord): BasketVersionItem {
  return {
    id: item.id,
    sku: {
      id: item.sku_id,
      code: item.sku_code,
      name: item.sku_name,
      archived: item.skuArchived,
    },
    our_price: item.our_price,
    our_regular_price: item.our_regular_price,
    our_promo_until: item.our_promo_until,
    sort_order: item.sortOrder,
    sales_volume: item.sales_volume,
    purchase_price: item.purchase_price,
  };
}
