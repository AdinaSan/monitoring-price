import { ROW_STATUS } from "@pm/i18n";
import type { AppRow, PackUnit, PatchRowBody } from "@/shared/api/contracts/collection";

/** Аналог вместо нашего SKU (WA-4.01): бренд, фасовка на полке, описание. */
export interface AnalogDraft {
  brand: string;
  packQty: number;
  packUnit: PackUnit;
  description: string | null;
}

/** Диапазон цен на базаре (WA-4.02): в индекс идёт средняя. */
export interface BazaarDraft {
  min: number;
  max: number;
}

/** Детали промо с ценника (WA-4.03): механика, «Акция до» (YYYY-MM-DD), цена по карте. */
export interface PromoDraft {
  typeId: string | null;
  until: string | null;
  cardPrice: number | null;
}

/** То, что оператор внёс в карточку: основа тела `PATCH /app/rows/{id}` и оптимистичной строки. */
export interface RowDraft {
  availability: "in" | "oos" | "analog";
  shelfPrice: number | null;
  regularPrice: number | null;
  comment: string | null;
  analog: AnalogDraft | null;
  bazaar: BazaarDraft | null;
  promo: PromoDraft | null;
}

function promoBody(promo: PromoDraft | null): Pick<PatchRowBody, "promo"> {
  if (promo === null) return {};
  return { promo: { type_id: promo.typeId, until: promo.until, card_price: promo.cardPrice } };
}

/**
 * Тело PATCH: строка сохраняется целиком, поэтому то, чего нет в черновике (аналог, базар, промо),
 * сервер очищает. «Нет в наличии» — без цен; базар — диапазон вместо цены на полке.
 */
export function toPatchBody(draft: RowDraft, version: number): PatchRowBody {
  if (draft.availability === "oos") {
    return { version, availability: "oos", comment: draft.comment };
  }
  if (draft.bazaar !== null && draft.availability === "in") {
    return {
      version,
      availability: "in",
      bazaar: { min_price: draft.bazaar.min, max_price: draft.bazaar.max },
      comment: draft.comment,
    };
  }
  return {
    version,
    availability: draft.availability,
    ...(draft.shelfPrice === null ? {} : { shelf_price: draft.shelfPrice }),
    regular_price: draft.regularPrice,
    comment: draft.comment,
    ...(draft.analog === null
      ? {}
      : {
          analog: {
            brand: draft.analog.brand,
            pack_qty: draft.analog.packQty,
            pack_unit: draft.analog.packUnit,
            description: draft.analog.description,
          },
        }),
    ...promoBody(draft.promo),
  };
}

/** Средняя диапазона базара — как на сервере: середина, округлённая до сума. */
export function bazaarAverage(range: BazaarDraft): number {
  return Math.round((range.min + range.max) / 2);
}

/**
 * Оптимистичная строка до ответа сервера: статус «Внесено». Предупреждения и пересчёт аналога
 * считает только сервер: они придут в ответе и заменят эту строку.
 */
export function applyDraft(row: AppRow, draft: RowDraft): AppRow {
  const priced = draft.availability !== "oos";
  const shelf = !priced ? null : draft.bazaar ? bazaarAverage(draft.bazaar) : draft.shelfPrice;
  const regular = priced && !draft.bazaar ? draft.regularPrice : null;
  return {
    ...row,
    status: ROW_STATUS.ENTERED,
    availability: draft.availability,
    shelf_price: shelf,
    regular_price: regular,
    is_promo:
      (shelf !== null && regular !== null && shelf < regular) || Boolean(draft.promo?.typeId),
    comment: draft.comment,
    warnings: [],
    photo_requested: false,
  };
}

/** Строка после «✓ Актуально»: цены берутся из прошлых (контракт `POST /app/rows/actual`). */
export function applyActual(row: AppRow): AppRow {
  return {
    ...row,
    status: ROW_STATUS.ACTUAL,
    availability: "in",
    shelf_price: row.previous?.shelf_price ?? row.shelf_price,
    regular_price: row.previous?.regular_price ?? row.regular_price,
    is_promo: false,
    warnings: [],
    photo_requested: false,
  };
}
