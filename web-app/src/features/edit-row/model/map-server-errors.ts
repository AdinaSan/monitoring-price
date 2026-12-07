import type { UseFormReturn } from "react-hook-form";
import type { ApiError } from "@pm/api-client";
import { readErrorDetails } from "@/shared/api/collection";
import { validationDetailsSchema } from "@/shared/api/contracts/collection";
import { ROW_FORM_ERROR, type RowFormErrorKey, type RowFormValues } from "./row-form-schema";

type FieldName = keyof RowFormValues;

/** Путь поля в 422 сервера → поле формы и ключ ошибки (правила те же, что у формы). */
const FIELD_BY_PATH: Readonly<Record<string, readonly [FieldName, RowFormErrorKey]>> = {
  shelf_price: ["shelfPrice", ROW_FORM_ERROR.SHELF_REQUIRED],
  regular_price: ["regularPrice", ROW_FORM_ERROR.REGULAR_BELOW_SHELF],
  "analog.brand": ["analogBrand", ROW_FORM_ERROR.ANALOG_BRAND_REQUIRED],
  analog: ["analogQty", ROW_FORM_ERROR.ANALOG_PACK_REQUIRED],
  "analog.pack_qty": ["analogQty", ROW_FORM_ERROR.ANALOG_PACK_REQUIRED],
  bazaar: ["bazaarMax", ROW_FORM_ERROR.BAZAAR_RANGE_REQUIRED],
  "bazaar.min_price": ["bazaarMin", ROW_FORM_ERROR.BAZAAR_MIN_ABOVE_MAX],
  "promo.card_price": ["cardPrice", ROW_FORM_ERROR.CARD_ABOVE_SHELF],
};

/**
 * 422 `VALIDATION_FAILED` → ошибки полей формы (`details.fields[].path`). Возвращает `true`,
 * если хотя бы одно поле опознано.
 */
export function applyServerErrors(error: ApiError, form: UseFormReturn<RowFormValues>): boolean {
  const details = readErrorDetails(error, validationDetailsSchema);
  let mapped = false;
  for (const field of details?.fields ?? []) {
    const target = FIELD_BY_PATH[field.path];
    if (!target) continue;
    form.setError(target[0], { message: target[1] });
    mapped = true;
  }
  return mapped;
}
