import type { TFunction } from "i18next";
import { z } from "zod";
import { PACK_UNITS, SKU_SETS, type CreateSkuRequest, type Sku } from "@/shared/api";

export const SKU_NAME_MAX = 200;
export const SKU_BRAND_MAX = 100;
export const SKU_SPEC_MAX = 500;
export const NO_CATEGORY = "none";
export const NO_UNIT = "none";
const EAN_PATTERN = /^(\d{8}|\d{13})$/;
const POSITIVE_NUMBER = /^\d+([.,]\d+)?$/;
const INTEGER = /^\d+$/;

/** Поля формы SKU; числа — строки, как в полях ввода. */
export function skuSchema(t: TFunction) {
  const optional = (max: number) => z.string().trim().max(max, t("catalog.err_too_long"));
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, t("catalog.err_name_required"))
        .max(SKU_NAME_MAX, t("catalog.err_too_long")),
      category_id: z.string(),
      pack_qty: z.string().trim(),
      pack_unit: z.string(),
      spec: optional(SKU_SPEC_MAX),
      ean: z
        .string()
        .trim()
        .refine((value) => value === "" || EAN_PATTERN.test(value), t("catalog.err_ean_format")),
      brand: optional(SKU_BRAND_MAX),
      km_number: z
        .string()
        .trim()
        .refine((value) => value === "" || INTEGER.test(value), t("catalog.err_km_number")),
      sets: z.array(z.enum(SKU_SETS)),
    })
    .superRefine((value, ctx) => {
      const hasQty = value.pack_qty !== "";
      const hasUnit = value.pack_unit !== NO_UNIT;
      if (hasQty && !POSITIVE_NUMBER.test(value.pack_qty)) {
        ctx.addIssue({ code: "custom", path: ["pack_qty"], message: t("catalog.err_pack_qty") });
      } else if (hasQty !== hasUnit) {
        ctx.addIssue({
          code: "custom",
          path: [hasQty ? "pack_unit" : "pack_qty"],
          message: t("catalog.err_pack_together"),
        });
      }
    });
}

export type SkuFormValues = z.infer<ReturnType<typeof skuSchema>>;

export const SKU_FIELDS = [
  "name",
  "category_id",
  "pack_qty",
  "pack_unit",
  "spec",
  "ean",
  "brand",
  "km_number",
  "sets",
] as const satisfies readonly (keyof SkuFormValues)[];
export type SkuField = (typeof SKU_FIELDS)[number];

export function isSkuField(value: string): value is SkuField {
  return SKU_FIELDS.some((field) => field === value);
}

export const EMPTY_SKU_VALUES: SkuFormValues = {
  name: "",
  category_id: NO_CATEGORY,
  pack_qty: "",
  pack_unit: NO_UNIT,
  spec: "",
  ean: "",
  brand: "",
  km_number: "",
  sets: [],
};

export function skuToValues(sku: Sku): SkuFormValues {
  return {
    name: sku.name,
    category_id: sku.category?.id ?? NO_CATEGORY,
    pack_qty: sku.pack_qty === null ? "" : String(sku.pack_qty),
    pack_unit: sku.pack_unit ?? NO_UNIT,
    spec: sku.spec ?? "",
    ean: sku.ean ?? "",
    brand: sku.brand ?? "",
    km_number: sku.km_number === null ? "" : String(sku.km_number),
    sets: sku.sets,
  };
}

function orNull(value: string): string | null {
  return value === "" ? null : value;
}

function packUnit(value: string): CreateSkuRequest["pack_unit"] {
  return PACK_UNITS.find((unit) => unit === value) ?? null;
}

/** Значения формы → тело запроса: пустое поле — `null`, десятичная запятая — точка. */
export function valuesToRequest(values: SkuFormValues): CreateSkuRequest {
  return {
    name: values.name,
    category_id: values.category_id === NO_CATEGORY ? null : values.category_id,
    brand: orNull(values.brand),
    pack_qty: values.pack_qty === "" ? null : Number(values.pack_qty.replace(",", ".")),
    pack_unit: packUnit(values.pack_unit),
    spec: orNull(values.spec),
    ean: orNull(values.ean),
    km_number: values.km_number === "" ? null : Number(values.km_number),
    sets: values.sets,
  };
}
