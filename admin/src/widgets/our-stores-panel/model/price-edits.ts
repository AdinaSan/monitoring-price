import type { TFunction } from "i18next";
import type { OurStorePrice, OurStorePriceGap, OurStorePriceInput } from "@/shared/api";

/** Верхняя граница цены в API (int32) и размер пакета сохранения. */
export const PRICE_MAX = 2_147_483_647;
export const PRICES_BATCH_MAX = 500;

/** Правка одной позиции: значения полей ввода как строки. */
export interface PriceEdit {
  price: string;
  regular: string;
}
export type PriceEdits = Readonly<Record<string, PriceEdit>>;

export interface PriceRowErrors {
  price?: string;
  regular?: string;
}

export interface PriceValidation {
  /** Ошибки по `basket_item_id`. */
  errors: Record<string, PriceRowErrors>;
  /** Тело `PUT /prices`; пусто, если есть ошибки. */
  items: OurStorePriceInput[];
}

const INTEGER = /^\d+$/;

/** Целые сумы больше нуля (пробелы — разделители тысяч); иначе `null`. */
export function parsePrice(value: string): number | null {
  const digits = value.replace(/\s/g, "");
  if (!INTEGER.test(digits)) return null;
  const parsed = Number(digits);
  return parsed > 0 && parsed <= PRICE_MAX ? parsed : null;
}

/** У позиции есть цена магазина (а не только место для неё). */
export function hasPrice(row: OurStorePrice | OurStorePriceGap): row is OurStorePrice {
  return "price" in row;
}

/** Исходные значения полей строки; у позиции без цены поля пустые. */
export function editOf(row: OurStorePrice | OurStorePriceGap): PriceEdit {
  if (!hasPrice(row)) return { price: "", regular: "" };
  return { price: String(row.price), regular: String(row.regular_price) };
}

/**
 * Проверка правок до отправки: цена полки и регулярная — целые сумы больше нуля,
 * регулярная не меньше цены полки (`regular_price ≥ price`); пустая регулярная = цене полки.
 * Сохраняется один запрос на все изменённые позиции.
 */
export function validatePriceEdits(edits: PriceEdits, t: TFunction): PriceValidation {
  const errors: Record<string, PriceRowErrors> = {};
  const items: OurStorePriceInput[] = [];
  for (const [id, edit] of Object.entries(edits)) {
    const price = parsePrice(edit.price);
    const regular = edit.regular.trim() === "" ? price : parsePrice(edit.regular);
    const row: PriceRowErrors = {};
    if (price === null) row.price = t("locations.err_price_int");
    if (regular === null) row.regular = t("locations.err_price_int");
    else if (price !== null && regular < price) row.regular = t("locations.err_regular_below");
    if (row.price || row.regular) errors[id] = row;
    else if (price !== null && regular !== null) {
      items.push({ basket_item_id: id, price, regular_price: regular });
    }
  }
  return { errors, items: Object.keys(errors).length > 0 ? [] : items };
}
