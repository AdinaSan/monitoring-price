import { DefaultPromoTypeCode } from '../../database/seeds/data/promo-types.data';
import type { PromoType } from './dto/promo-type.dto';
import { validateBundle, validateInputFields } from './promo-rules';
import { validationFailed } from '../../common/errors/field-errors';
import type { PromoTypeRow, PromoTypeValues } from './promo-types.repository';

const SYSTEM_CODES: ReadonlySet<string> = new Set(
  Object.values(DefaultPromoTypeCode),
);

export const AUDITED_FIELDS = [
  'name_ru',
  'name_uz',
  'name_en',
  'index_rule',
  'paid_qty',
  'free_qty',
  'input_fields',
  'is_visible',
] as const;

export function toPromoType(row: PromoTypeRow): PromoType {
  return {
    id: row.id,
    code: row.code,
    name_ru: row.nameRu,
    name_uz: row.nameUz,
    name_en: row.nameEn,
    index_rule: row.indexRule,
    paid_qty: row.paidQty,
    free_qty: row.freeQty,
    input_fields: row.inputFields,
    is_visible: row.isVisible,
    sort_order: row.sortOrder,
    is_system: SYSTEM_CODES.has(row.code),
    archived_at: row.archivedAt?.toISOString() ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export function state(promo: PromoType) {
  return {
    name_ru: promo.name_ru,
    name_uz: promo.name_uz,
    name_en: promo.name_en,
    index_rule: promo.index_rule,
    paid_qty: promo.paid_qty,
    free_qty: promo.free_qty,
    input_fields: promo.input_fields,
    is_visible: promo.is_visible,
  };
}

export function toValues(value: ReturnType<typeof state>): PromoTypeValues {
  return {
    nameRu: value.name_ru,
    nameUz: value.name_uz,
    nameEn: value.name_en,
    indexRule: value.index_rule,
    paidQty: value.paid_qty,
    freeQty: value.free_qty,
    inputFields: [...value.input_fields],
    isVisible: value.is_visible,
  };
}

export function assertRules(value: ReturnType<typeof state>): void {
  const errors = [
    ...validateBundle({ paidQty: value.paid_qty, freeQty: value.free_qty }),
    ...validateInputFields(value.input_fields),
  ];
  if (errors.length > 0) {
    throw validationFailed(errors);
  }
}
