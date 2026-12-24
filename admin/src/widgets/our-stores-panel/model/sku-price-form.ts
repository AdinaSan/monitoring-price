import type { TFunction } from "i18next";
import { z } from "zod";
import type { SaveSkuStorePriceRequest, SkuStorePrice } from "@/shared/api";
import { parsePrice } from "./price-edits";

export const SKU_PRICE_FIELDS = ["price", "regular_price", "promo_until"] as const;
export type SkuPriceField = (typeof SKU_PRICE_FIELDS)[number];

export function isSkuPriceField(value: string): value is SkuPriceField {
  return SKU_PRICE_FIELDS.some((field) => field === value);
}

/** Цена полки обязательна; обычная цена — пусто или не ниже цены полки; дата — `YYYY-MM-DD` или пусто. */
export function skuPriceSchema(t: TFunction) {
  return z
    .object({ price: z.string(), regular_price: z.string(), promo_until: z.string() })
    .superRefine((value, ctx) => {
      const price = parsePrice(value.price);
      const regular = parsePrice(value.regular_price);
      const fail = (path: SkuPriceField, message: string) =>
        ctx.addIssue({ code: "custom", path: [path], message });
      if (price === null) fail("price", t("locations.err_price_int"));
      if (value.regular_price.trim() === "") return;
      if (regular === null) fail("regular_price", t("locations.err_price_int"));
      else if (price !== null && regular < price) {
        fail("regular_price", t("locations.err_regular_below"));
      }
    });
}
export type SkuPriceValues = z.infer<ReturnType<typeof skuPriceSchema>>;

const text = (value: string | number | null) => (value === null ? "" : String(value));

export function toSkuPriceValues(row: SkuStorePrice): SkuPriceValues {
  return {
    price: text(row.price),
    regular_price: text(row.regular_price),
    promo_until: text(row.promo_until),
  };
}

/** Проверенные значения формы → тело `PUT`: пустые поля — `null`. */
export function toSkuPriceRequest(values: SkuPriceValues): SaveSkuStorePriceRequest {
  return {
    price: parsePrice(values.price) ?? 0,
    regular_price: parsePrice(values.regular_price),
    promo_until: values.promo_until === "" ? null : values.promo_until,
  };
}
