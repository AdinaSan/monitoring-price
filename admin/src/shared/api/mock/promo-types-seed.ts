import type { PromoType } from "../types";
import { MOCK_NOW_ISO, seedId } from "./common";

const KIND_PROMO = 41;

type Row = readonly [
  code: string,
  ru: string,
  uz: string,
  en: string,
  rule: PromoType["index_rule"],
  paid: number | null,
  free: number | null,
  fields: PromoType["input_fields"],
];

const ROWS: readonly Row[] = [
  ["one_plus_one", "1+1", "1+1", "1+1", "count", 1, 1, ["promo_until"]],
  ["two_plus_one", "2+1", "2+1", "2+1", "count", 2, 1, ["promo_until"]],
  [
    "card_price",
    "Цена по карте",
    "Karta boʻyicha narx",
    "Card price",
    "exclude",
    null,
    null,
    ["card_price", "promo_until"],
  ],
  [
    "discount_percent",
    "Скидка %",
    "Chegirma %",
    "Discount %",
    "count",
    null,
    null,
    ["regular_price", "discount_percent", "promo_until"],
  ],
  ["other", "Другое", "Boshqa", "Other", "exclude", null, null, ["mechanic_note"]],
  [
    "used_receipt_discount",
    "Скидка по чеку от суммы",
    "Summadan chek chegirmasi",
    "Receipt total discount",
    "exclude",
    null,
    null,
    ["mechanic_note"],
  ],
];

/** Пять встроенных типов промо (`is_system`) как в сиде бэкенда и один пользовательский, уже использованный в заданиях (`used_…`). */
export function seedPromoTypes(): PromoType[] {
  return ROWS.map(([code, ru, uz, en, rule, paid, free, fields], index) => ({
    id: seedId(KIND_PROMO, index + 1),
    code,
    name_ru: ru,
    name_uz: uz,
    name_en: en,
    index_rule: rule,
    paid_qty: paid,
    free_qty: free,
    input_fields: [...fields],
    is_visible: true,
    sort_order: index,
    is_system: !code.startsWith("used_"),
    archived_at: null,
    created_at: MOCK_NOW_ISO,
    updated_at: MOCK_NOW_ISO,
  }));
}
