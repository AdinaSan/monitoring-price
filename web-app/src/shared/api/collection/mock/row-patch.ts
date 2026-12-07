import type { AppRow, PackUnit, PatchRowBody } from "../../contracts/collection";
import { NO_OFFICE_FIELDS } from "./fixtures-rows";
import { priceWarnings } from "./rules";

interface FieldError {
  path: string;
  code: string;
  message: string;
}

/** Множитель к базовой единице (г, мл, шт) и величина — как у сервера. */
const UNIT_BASE: Readonly<Record<PackUnit, { dimension: string; factor: number }>> = {
  g: { dimension: "mass", factor: 1 },
  kg: { dimension: "mass", factor: 1000 },
  ml: { dimension: "volume", factor: 1 },
  l: { dimension: "volume", factor: 1000 },
  pcs: { dimension: "count", factor: 1 },
};
const CENTS = 100;

/** Ошибки полей тела PATCH — те же правила, что у сервера (контракт, S3–S4). */
export function patchErrors(body: PatchRowBody, isBazaar: boolean): FieldError[] {
  const fields: FieldError[] = [];
  const add = (path: string, message: string) => fields.push({ path, code: "custom", message });
  if (body.availability === "oos") return fields;
  if (body.availability === "analog" && !body.analog) add("analog", "analog is required");
  if (body.bazaar) {
    if (!isBazaar) add("bazaar", "a price range is allowed only in bazaar markets");
    if (body.bazaar.min_price > body.bazaar.max_price) add("bazaar.min_price", "min > max");
    return fields;
  }
  if (!(body.shelf_price && body.shelf_price > 0)) add("shelf_price", "shelf_price is required");
  if (
    body.shelf_price != null &&
    body.regular_price != null &&
    body.regular_price < body.shelf_price
  ) {
    add("regular_price", "regular < shelf");
  }
  const card = body.promo?.card_price;
  if (card != null && body.shelf_price != null && card > body.shelf_price) {
    add("promo.card_price", "card > shelf");
  }
  return fields;
}

function perOurPack(price: number | null, body: PatchRowBody, row: AppRow): number | null {
  const analog = body.analog;
  const our = row.sku.pack;
  if (price === null || !analog || !our) return null;
  const from = UNIT_BASE[analog.pack_unit];
  const to = UNIT_BASE[our.unit];
  if (from.dimension !== to.dimension) return null;
  const value = (price * our.qty * to.factor) / (analog.pack_qty * from.factor);
  return Math.round(value * CENTS) / CENTS;
}

/** Строка после сохранения в моке: цены, аналог, базар, промо и предупреждения к прошлой цене. */
export function applyPatch(row: AppRow, body: PatchRowBody): AppRow {
  const priced = body.availability !== "oos";
  const range = priced ? body.bazaar : undefined;
  const avg = range ? Math.round((range.min_price + range.max_price) / 2) : null;
  const shelf = !priced ? null : (avg ?? body.shelf_price ?? null);
  const regular = priced && !range ? (body.regular_price ?? null) : null;
  const pack = perOurPack(shelf, body, row);
  const warnings = priceWarnings(pack === null ? shelf : Math.round(pack), row.previous);
  const promo = priced && !range ? body.promo : undefined;
  return {
    ...row,
    ...NO_OFFICE_FIELDS,
    version: row.version + 1,
    availability: body.availability,
    shelf_price: shelf,
    regular_price: regular,
    is_promo: (shelf !== null && regular !== null && shelf < regular) || Boolean(promo?.type_id),
    comment: body.comment ?? null,
    warnings,
    photo_requested: warnings.length > 0,
    status: warnings.length > 0 ? "attention" : "entered",
    analog:
      priced && body.analog
        ? {
            brand: body.analog.brand,
            pack_qty: body.analog.pack_qty,
            pack_unit: body.analog.pack_unit,
            description: body.analog.description ?? null,
          }
        : null,
    price_per_our_pack: pack,
    bazaar: range && avg !== null ? { ...range, avg_price: avg } : null,
    promo: promo
      ? {
          type_id: promo.type_id ?? null,
          discount_percent: promo.discount_percent ?? null,
          until: promo.until ?? null,
          note: promo.note ?? null,
          card_price: promo.card_price ?? null,
        }
      : null,
  };
}
