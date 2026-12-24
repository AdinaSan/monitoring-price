import type { Sku } from './dto/sku.dto';
import { sortSkuSets } from './sku-sets';
import type { SkuRow } from './skus.repository';

/** Поля SKU, изменения которых попадают в diff аудита. */
export const SKU_AUDITED_FIELDS = [
  'name',
  'category_id',
  'brand',
  'pack_qty',
  'pack_unit',
  'spec',
  'ean',
  'km_number',
  'sets',
] as const;

export function toSku(row: SkuRow): Sku {
  return {
    id: row.id,
    code: row.code,
    source: row.source,
    name: row.name,
    category:
      row.categoryId === null || row.categoryNameRu === null
        ? null
        : {
            id: row.categoryId,
            sap_code: row.categorySapCode,
            name_ru: row.categoryNameRu,
            product_group: row.categoryGroup,
          },
    brand: row.brand,
    pack_qty: row.packQty,
    pack_unit: row.packUnit,
    spec: row.spec,
    ean: row.ean,
    km_number: row.kmNumber,
    sets: sortSkuSets(row.sets),
    baskets_count: row.basketsCount,
    archived_at: row.archivedAt?.toISOString() ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

/** Состояние для diff аудита: категория — по id. */
export function skuAuditState(sku: Sku) {
  return {
    name: sku.name,
    category_id: sku.category?.id ?? null,
    brand: sku.brand,
    pack_qty: sku.pack_qty,
    pack_unit: sku.pack_unit,
    spec: sku.spec,
    ean: sku.ean,
    km_number: sku.km_number,
    sets: sku.sets,
  };
}
