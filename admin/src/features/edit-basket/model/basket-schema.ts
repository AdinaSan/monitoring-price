import type { TFunction } from "i18next";
import { z } from "zod";
import { BASKET_DESCRIPTION_MAX, BASKET_NAME_MAX, type Basket } from "@/shared/api";

const BASKET_FIELDS = ["name", "kind", "description", "owner_id"] as const;
export type BasketField = (typeof BASKET_FIELDS)[number];

export function isBasketField(value: string): value is BasketField {
  return BASKET_FIELDS.some((field) => field === value);
}

/** Правка корзины: тип, название, описание и ответственный (пусто — без ответственного). */
export function basketSchema(t: TFunction) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("baskets.err_name"))
      .max(BASKET_NAME_MAX, t("baskets.err_too_long")),
    kind: z.enum(["regular", "once"]),
    description: z.string().trim().max(BASKET_DESCRIPTION_MAX, t("baskets.err_too_long")),
    owner_id: z.string(),
  });
}

export type BasketFormValues = z.infer<ReturnType<typeof basketSchema>>;

export function basketToValues(basket: Basket): BasketFormValues {
  return {
    name: basket.name,
    kind: basket.kind,
    description: basket.description ?? "",
    owner_id: basket.owner?.id ?? "",
  };
}
