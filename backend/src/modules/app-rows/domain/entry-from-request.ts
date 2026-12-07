import { ChainKind } from '../../../common/enums';
import {
  fieldError,
  validationFailed,
} from '../../../common/errors/field-errors';
import type { UpdateRowRequest } from '../dto/update-row.dto';
import type { Pack } from './pack-conversion';
import type { RowEntry } from './row-entry';

/** Наша фасовка SKU, если она задана целиком. */
export function ourPackOf(sku: {
  packQty: number | null;
  packUnit: Pack['unit'] | null;
}): Pack | null {
  return sku.packQty === null || sku.packUnit === null
    ? null
    : { qty: sku.packQty, unit: sku.packUnit };
}

/**
 * Ввод оператора из тела `PATCH /app/rows/{id}`. Правила, которые зависят от маркета: диапазон
 * цен — только на базаре (BE-4.02); тип промо проверяет сервис (нужна БД).
 */
export function entryFromRequest(
  body: UpdateRowRequest,
  storeKind: ChainKind,
): RowEntry {
  if (body.bazaar && storeKind !== ChainKind.Bazaar) {
    throw validationFailed([
      fieldError('bazaar', 'a price range is allowed only in bazaar markets'),
    ]);
  }
  return {
    availability: body.availability,
    shelfPrice: body.shelf_price,
    regularPrice: body.regular_price,
    comment: body.comment,
    analog: body.analog
      ? {
          brand: body.analog.brand,
          packQty: body.analog.pack_qty,
          packUnit: body.analog.pack_unit,
          description: body.analog.description ?? null,
        }
      : null,
    bazaar: body.bazaar
      ? { minPrice: body.bazaar.min_price, maxPrice: body.bazaar.max_price }
      : null,
    promo: body.promo
      ? {
          typeId: body.promo.type_id ?? null,
          discountPercent: body.promo.discount_percent ?? null,
          until: body.promo.until ?? null,
          note: body.promo.note ?? null,
          cardPrice: body.promo.card_price ?? null,
        }
      : null,
  };
}
