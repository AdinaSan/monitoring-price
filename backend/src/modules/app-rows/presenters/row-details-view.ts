import type { taskRows } from '../../../database/schema';
import type { AppRow } from '../dto/app-row.dto';

type TaskRow = typeof taskRows.$inferSelect;

/** Аналог, базар и промо строки для ответа API (S4). */
export function rowDetailsView(
  row: TaskRow,
): Pick<AppRow, 'analog' | 'price_per_our_pack' | 'bazaar' | 'promo'> {
  const hasPromoDetails =
    row.promoTypeId !== null ||
    row.promoDiscountPercent !== null ||
    row.promoUntil !== null ||
    row.promoNote !== null ||
    row.cardPrice !== null;
  return {
    analog:
      row.analogBrand !== null &&
      row.analogPackQty !== null &&
      row.analogPackUnit !== null
        ? {
            brand: row.analogBrand,
            pack_qty: row.analogPackQty,
            pack_unit: row.analogPackUnit,
            description: row.analogDescription,
          }
        : null,
    price_per_our_pack: row.pricePerOurPack,
    bazaar:
      row.isBazaarRange &&
      row.bazaarMinPrice !== null &&
      row.bazaarMaxPrice !== null &&
      row.bazaarAvgPrice !== null
        ? {
            min_price: row.bazaarMinPrice,
            max_price: row.bazaarMaxPrice,
            avg_price: row.bazaarAvgPrice,
          }
        : null,
    promo: hasPromoDetails
      ? {
          type_id: row.promoTypeId,
          discount_percent: row.promoDiscountPercent,
          until: row.promoUntil,
          note: row.promoNote,
          card_price: row.cardPrice,
        }
      : null,
  };
}
