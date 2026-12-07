import type {
  PackUnit,
  RowAvailability,
  RowStatus,
  RowWarning,
} from '../../common/enums';

/**
 * Состояние строки, которое пишется в историю (ТЗ §7, правило 7): статус, наличие, цены,
 * промо, комментарий, предупреждения. Ключи — snake_case, как в API и `row_events`.
 * Коммерческих полей (закуп, объём, оборот) в строке задания нет и в историю они не попадают.
 */
export interface RowSnapshot {
  status: RowStatus;
  availability: RowAvailability | null;
  shelf_price: number | null;
  regular_price: number | null;
  is_promo: boolean;
  comment: string | null;
  warnings: RowWarning[];
  analog_brand: string | null;
  analog_description: string | null;
  analog_pack_qty: number | null;
  analog_pack_unit: PackUnit | null;
  price_per_our_pack: number | null;
  is_bazaar_range: boolean;
  bazaar_min_price: number | null;
  bazaar_max_price: number | null;
  bazaar_avg_price: number | null;
  promo_type_id: string | null;
  promo_discount_percent: number | null;
  promo_until: string | null;
  promo_note: string | null;
  card_price: number | null;
}

/** Аналог, базар и детали промо (S4): имена — как у колонок `task_rows`. */
export interface RowExtras {
  analogBrand: string | null;
  analogDescription: string | null;
  analogPackQty: number | null;
  analogPackUnit: PackUnit | null;
  pricePerOurPack: number | null;
  isBazaarRange: boolean;
  bazaarMinPrice: number | null;
  bazaarMaxPrice: number | null;
  bazaarAvgPrice: number | null;
  promoTypeId: string | null;
  promoDiscountPercent: number | null;
  promoUntil: string | null;
  promoNote: string | null;
  cardPrice: number | null;
}

/** Без аналога, базара и деталей промо. */
export const EMPTY_ROW_EXTRAS: RowExtras = {
  analogBrand: null,
  analogDescription: null,
  analogPackQty: null,
  analogPackUnit: null,
  pricePerOurPack: null,
  isBazaarRange: false,
  bazaarMinPrice: null,
  bazaarMaxPrice: null,
  bazaarAvgPrice: null,
  promoTypeId: null,
  promoDiscountPercent: null,
  promoUntil: null,
  promoNote: null,
  cardPrice: null,
};

/** Поля строки задания (camelCase из Drizzle), из которых строится снимок. */
export interface RowState extends RowExtras {
  status: RowStatus;
  availability: RowAvailability | null;
  shelfPrice: number | null;
  regularPrice: number | null;
  isPromo: boolean;
  comment: string | null;
  warnings: readonly RowWarning[];
}

export type PartialRowSnapshot = Partial<RowSnapshot>;

/** Порядок полей в истории. */
export const ROW_SNAPSHOT_FIELDS = [
  'status',
  'availability',
  'shelf_price',
  'regular_price',
  'is_promo',
  'comment',
  'warnings',
  'analog_brand',
  'analog_description',
  'analog_pack_qty',
  'analog_pack_unit',
  'price_per_our_pack',
  'is_bazaar_range',
  'bazaar_min_price',
  'bazaar_max_price',
  'bazaar_avg_price',
  'promo_type_id',
  'promo_discount_percent',
  'promo_until',
  'promo_note',
  'card_price',
] as const satisfies readonly (keyof RowSnapshot)[];

export function toRowSnapshot(state: RowState): RowSnapshot {
  return {
    status: state.status,
    availability: state.availability,
    shelf_price: state.shelfPrice,
    regular_price: state.regularPrice,
    is_promo: state.isPromo,
    comment: state.comment,
    warnings: [...state.warnings],
    analog_brand: state.analogBrand,
    analog_description: state.analogDescription,
    analog_pack_qty: state.analogPackQty,
    analog_pack_unit: state.analogPackUnit,
    price_per_our_pack: state.pricePerOurPack,
    is_bazaar_range: state.isBazaarRange,
    bazaar_min_price: state.bazaarMinPrice,
    bazaar_max_price: state.bazaarMaxPrice,
    bazaar_avg_price: state.bazaarAvgPrice,
    promo_type_id: state.promoTypeId,
    promo_discount_percent: state.promoDiscountPercent,
    promo_until: state.promoUntil,
    promo_note: state.promoNote,
    card_price: state.cardPrice,
  };
}

function copyField<K extends keyof RowSnapshot>(
  target: Partial<Pick<RowSnapshot, K>>,
  source: Pick<RowSnapshot, K>,
  key: K,
): void {
  target[key] = source[key];
}

/** «Было → стало»: только изменившиеся поля (оба объекта пустые, если ничего не изменилось). */
export function diffRowStates(
  before: RowState,
  after: RowState,
): { before: PartialRowSnapshot; after: PartialRowSnapshot } {
  const was = toRowSnapshot(before);
  const now = toRowSnapshot(after);
  const changedBefore: PartialRowSnapshot = {};
  const changedAfter: PartialRowSnapshot = {};
  for (const key of ROW_SNAPSHOT_FIELDS) {
    if (JSON.stringify(was[key]) !== JSON.stringify(now[key])) {
      copyField(changedBefore, was, key);
      copyField(changedAfter, now, key);
    }
  }
  return { before: changedBefore, after: changedAfter };
}
