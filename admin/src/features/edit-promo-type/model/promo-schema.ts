import type { TFunction } from "i18next";
import { z } from "zod";
import {
  PROMO_INDEX_RULES,
  PROMO_INPUT_FIELDS,
  type CreatePromoTypeRequest,
  type UpdatePromoTypeRequest,
  type PromoType,
} from "@/shared/api";

export const PROMO_NAME_MAX = 60;
export const BUNDLE_MAX = 99;
const CODE_PATTERN = /^[a-z][a-z0-9_]{1,39}$/;

export function promoSchema(t: TFunction) {
  const name = z
    .string()
    .trim()
    .min(1, t("promo_types.err_required"))
    .max(PROMO_NAME_MAX, t("promo_types.err_too_long"));
  const qty = z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= BUNDLE_MAX),
      t("promo_types.err_bundle_qty", { max: BUNDLE_MAX }),
    );
  return z
    .object({
      code: z
        .string()
        .trim()
        .refine((value) => value === "" || CODE_PATTERN.test(value), t("promo_types.err_code")),
      name_ru: name,
      name_uz: name,
      name_en: name,
      index_rule: z.enum(PROMO_INDEX_RULES),
      paid_qty: qty,
      free_qty: qty,
      input_fields: z.array(z.enum(PROMO_INPUT_FIELDS)),
      is_visible: z.boolean(),
    })
    .superRefine((value, ctx) => {
      if ((value.paid_qty === "") !== (value.free_qty === "")) {
        const path = value.paid_qty === "" ? "paid_qty" : "free_qty";
        ctx.addIssue({
          code: "custom",
          path: [path],
          message: t("promo_types.err_bundle_together"),
        });
      }
    });
}

export type PromoFormValues = z.infer<ReturnType<typeof promoSchema>>;

export const PROMO_FIELDS = [
  "code",
  "name_ru",
  "name_uz",
  "name_en",
  "index_rule",
  "paid_qty",
  "free_qty",
  "input_fields",
  "is_visible",
] as const satisfies readonly (keyof PromoFormValues)[];

export const EMPTY_PROMO: PromoFormValues = {
  code: "",
  name_ru: "",
  name_uz: "",
  name_en: "",
  index_rule: "count",
  paid_qty: "",
  free_qty: "",
  input_fields: [],
  is_visible: true,
};

export function promoToValues(type: PromoType): PromoFormValues {
  return {
    code: type.code,
    name_ru: type.name_ru,
    name_uz: type.name_uz,
    name_en: type.name_en,
    index_rule: type.index_rule,
    paid_qty: type.paid_qty === null ? "" : String(type.paid_qty),
    free_qty: type.free_qty === null ? "" : String(type.free_qty),
    input_fields: [...type.input_fields],
    is_visible: type.is_visible,
  };
}

/** Значения формы → тело изменения (код не меняется). */
export function promoToBody(values: PromoFormValues): UpdatePromoTypeRequest {
  const { paid_qty: paid, free_qty: free } = values;
  return {
    name_ru: values.name_ru,
    name_uz: values.name_uz,
    name_en: values.name_en,
    index_rule: values.index_rule,
    input_fields: values.input_fields,
    is_visible: values.is_visible,
    paid_qty: paid === "" ? null : Number(paid),
    free_qty: free === "" ? null : Number(free),
  };
}

/** Значения формы → тело создания; код пустой — его присвоит сервер. */
export function promoToRequest(values: PromoFormValues): CreatePromoTypeRequest {
  const body = promoToBody(values);
  return {
    name_ru: body.name_ru ?? "",
    name_uz: body.name_uz ?? "",
    name_en: body.name_en ?? "",
    index_rule: body.index_rule ?? "count",
    input_fields: body.input_fields ?? [],
    is_visible: body.is_visible ?? true,
    paid_qty: body.paid_qty ?? null,
    free_qty: body.free_qty ?? null,
    ...(values.code === "" ? {} : { code: values.code }),
  };
}
