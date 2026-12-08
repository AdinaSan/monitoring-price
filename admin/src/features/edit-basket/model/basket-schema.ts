import type { TFunction } from "i18next";
import { z } from "zod";
import {
  BASKET_CODE_MAX,
  BASKET_DESCRIPTION_MAX,
  BASKET_NAME_MAX,
  type Basket,
} from "@/shared/api";

const CODE_PATTERN = /^[A-Z][A-Z0-9_]*$/;

export const BASKET_FIELDS = ["code", "name", "description", "owner_id"] as const;
export type BasketField = (typeof BASKET_FIELDS)[number];

export function isBasketField(value: string): value is BasketField {
  return BASKET_FIELDS.some((field) => field === value);
}

/** Форма корзины: код (только при создании), название, описание и ответственный (пусто — без ответственного). */
export function basketSchema(t: TFunction, withCode: boolean) {
  return z.object({
    code: withCode
      ? z
          .string()
          .trim()
          .max(BASKET_CODE_MAX, t("baskets.err_too_long"))
          .regex(CODE_PATTERN, t("baskets.err_code"))
      : z.string(),
    name: z
      .string()
      .trim()
      .min(1, t("baskets.err_name"))
      .max(BASKET_NAME_MAX, t("baskets.err_too_long")),
    description: z.string().trim().max(BASKET_DESCRIPTION_MAX, t("baskets.err_too_long")),
    owner_id: z.string(),
  });
}

export type BasketFormValues = z.infer<ReturnType<typeof basketSchema>>;

export function basketToValues(basket: Basket | null): BasketFormValues {
  return {
    code: basket?.code ?? "",
    name: basket?.name ?? "",
    description: basket?.description ?? "",
    owner_id: basket?.owner?.id ?? "",
  };
}
