import type { PackUnit } from '../../../common/enums';
import {
  EMPTY_ROW_EXTRAS,
  type RowExtras,
} from '../../row-history/row-snapshot';
import { type Pack, pricePerOurPack } from './pack-conversion';

/** Аналог вместо нашего SKU (BE-4.01): бренд, фасовка, описание. */
export interface AnalogEntry {
  brand: string;
  packQty: number;
  packUnit: PackUnit;
  description: string | null;
}

/** Цена на базаре диапазоном (BE-4.02): в PI идёт средняя. */
export interface BazaarEntry {
  minPrice: number;
  maxPrice: number;
}

/** Детали промо (BE-4.03): механика из типов промо, скидка %, «Акция до» (YYYY-MM-DD), заметка. */
export interface PromoEntry {
  typeId: string | null;
  discountPercent: number | null;
  until: string | null;
  note: string | null;
  /** Цена по карте магазина, сум (Q-44). */
  cardPrice: number | null;
}

/** Средняя базара — округлённая до сума середина диапазона. */
export function bazaarAverage(range: BazaarEntry): number {
  return Math.round((range.minPrice + range.maxPrice) / 2);
}

/** Поля аналога, базара и промо для записи; `shelfPrice` — цена аналога за его упаковку. */
export function rowExtras(
  shelfPrice: number | null,
  entry: {
    analog?: AnalogEntry | null;
    bazaar?: BazaarEntry | null;
    promo?: PromoEntry | null;
  },
  ourPack: Pack | null,
): RowExtras {
  const extras: RowExtras = { ...EMPTY_ROW_EXTRAS };
  const { analog, bazaar, promo } = entry;
  if (analog) {
    extras.analogBrand = analog.brand;
    extras.analogDescription = analog.description;
    extras.analogPackQty = analog.packQty;
    extras.analogPackUnit = analog.packUnit;
    extras.pricePerOurPack =
      shelfPrice === null
        ? null
        : pricePerOurPack(
            shelfPrice,
            { qty: analog.packQty, unit: analog.packUnit },
            ourPack,
          );
  }
  if (bazaar) {
    extras.isBazaarRange = true;
    extras.bazaarMinPrice = bazaar.minPrice;
    extras.bazaarMaxPrice = bazaar.maxPrice;
    extras.bazaarAvgPrice = bazaarAverage(bazaar);
  }
  if (promo) {
    extras.promoTypeId = promo.typeId;
    extras.promoDiscountPercent = promo.discountPercent;
    extras.promoUntil = promo.until;
    extras.promoNote = promo.note;
    extras.cardPrice = promo.cardPrice;
  }
  return extras;
}
