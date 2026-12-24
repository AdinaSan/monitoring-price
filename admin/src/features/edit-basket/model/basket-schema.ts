import type { TFunction } from "i18next";
import { z } from "zod";
import { EMPTY_WAVE_DATES, waveDatesErrors } from "@/entities/basket";
import {
  BASKET_CODE_MAX,
  BASKET_DESCRIPTION_MAX,
  BASKET_NAME_MAX,
  FREQUENCIES,
  type Basket,
} from "@/shared/api";

const CODE_PATTERN = /^[A-Z][A-Z0-9_]*$/;

export const BASKET_FIELDS = ["code", "name", "description", "owner_id", "operator_ids"] as const;
export type BasketField = (typeof BASKET_FIELDS)[number];

export function isBasketField(value: string): value is BasketField {
  return BASKET_FIELDS.some((field) => field === value);
}

const datesSchema = z.object({
  start: z.string(),
  end: z.string(),
  repeat: z.enum(FREQUENCIES),
});

/**
 * Форма корзины: код, операторы и сроки — только при создании (дальше у них свои разделы на странице),
 * название, описание и ответственный (пусто — без ответственного). Сроки можно не указывать.
 */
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
    operator_ids: z.array(z.string()),
    dates: datesSchema.superRefine((dates, ctx) => {
      if (dates.start === "" && dates.end === "") return;
      for (const [field, message] of Object.entries(waveDatesErrors(dates, t))) {
        ctx.addIssue({ code: "custom", path: [field], message });
      }
    }),
  });
}

export type BasketFormValues = z.infer<ReturnType<typeof basketSchema>>;

export function basketToValues(basket: Basket | null): BasketFormValues {
  return {
    code: basket?.code ?? "",
    name: basket?.name ?? "",
    description: basket?.description ?? "",
    owner_id: basket?.owner?.id ?? "",
    operator_ids: [],
    dates: EMPTY_WAVE_DATES,
  };
}
