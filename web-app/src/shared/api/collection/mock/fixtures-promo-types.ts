import type { AppPromoType } from "../../contracts/collection";

/** Механики промо мока — как сид бэкенда (`promo-types.data.ts`). */
export const MOCK_PROMO_TYPES: readonly AppPromoType[] = [
  {
    id: "promo-one-plus-one",
    code: "one_plus_one",
    name_ru: "1+1",
    name_uz: "1+1",
    name_en: "1+1",
    paid_qty: 1,
    free_qty: 1,
    input_fields: ["promo_until"],
  },
  {
    id: "promo-card",
    code: "card_price",
    name_ru: "Цена по карте",
    name_uz: "Karta boʻyicha narx",
    name_en: "Card price",
    paid_qty: null,
    free_qty: null,
    input_fields: ["card_price", "promo_until"],
  },
  {
    id: "promo-discount",
    code: "discount_percent",
    name_ru: "Скидка %",
    name_uz: "Chegirma %",
    name_en: "Discount %",
    paid_qty: null,
    free_qty: null,
    input_fields: ["regular_price", "discount_percent", "promo_until"],
  },
  {
    id: "promo-other",
    code: "other",
    name_ru: "Другое",
    name_uz: "Boshqa",
    name_en: "Other",
    paid_qty: null,
    free_qty: null,
    input_fields: ["mechanic_note"],
  },
];
