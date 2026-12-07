import { z } from "zod";
import { COMMENT_MAX_LENGTH } from "@/shared/config/constants";
import { toAmount } from "./price-input";
import { toQuantity } from "./quantity-input";

/** Ключи ошибок формы (подписи — в словаре `app.card.errors.*`). */
export const ROW_FORM_ERROR = {
  AVAILABILITY_REQUIRED: "availability_required",
  SHELF_REQUIRED: "shelf_required",
  REGULAR_BELOW_SHELF: "regular_below_shelf",
  COMMENT_TOO_LONG: "comment_too_long",
  ANALOG_BRAND_REQUIRED: "analog_brand_required",
  ANALOG_PACK_REQUIRED: "analog_pack_required",
  BAZAAR_RANGE_REQUIRED: "bazaar_range_required",
  BAZAAR_MIN_ABOVE_MAX: "bazaar_min_above_max",
  CARD_ABOVE_SHELF: "card_above_shelf",
} as const;

export type RowFormErrorKey = (typeof ROW_FORM_ERROR)[keyof typeof ROW_FORM_ERROR];

/** `unset` — оператор ещё не выбрал наличие (строка не отмечена). */
export const availabilityChoiceSchema = z.enum(["in", "oos", "analog", "unset"]);

const digitsSchema = z.string().regex(/^\d*$/);
const packUnitSchema = z.enum(["g", "kg", "ml", "l", "pcs", ""]);

interface Issue {
  path: string;
  message: RowFormErrorKey;
}

/**
 * Форма карточки SKU. Цены — строкой цифр (формат с пробелами — только в отображении).
 * Правила (ТЗ §4, контракт): «Есть» и «Аналог» требуют цену на полке, кроме диапазона базара;
 * регулярная не меньше цены на полке; цена по карте не больше цены на полке; у аналога —
 * бренд и фасовка; у диапазона — мин. и макс., мин. не больше макс.
 */
export const rowFormSchema = z
  .object({
    availability: availabilityChoiceSchema,
    shelfPrice: digitsSchema,
    regularPrice: digitsSchema,
    comment: z.string().max(COMMENT_MAX_LENGTH, ROW_FORM_ERROR.COMMENT_TOO_LONG),
    analogBrand: z.string(),
    analogQty: z.string(),
    analogUnit: packUnitSchema,
    analogDescription: z.string(),
    bazaarRange: z.boolean(),
    bazaarMin: digitsSchema,
    bazaarMax: digitsSchema,
    promoTypeId: z.string(),
    promoUntil: z.string(),
    cardPrice: digitsSchema,
  })
  .superRefine((value, ctx) => {
    for (const issue of rowFormIssues(value)) {
      ctx.addIssue({ code: "custom", path: [issue.path], message: issue.message });
    }
  });

export type RowFormValues = z.infer<typeof rowFormSchema>;

function rowFormIssues(value: RowFormValues): Issue[] {
  if (value.availability === "unset") {
    return [{ path: "availability", message: ROW_FORM_ERROR.AVAILABILITY_REQUIRED }];
  }
  if (value.availability === "oos") return [];
  const issues: Issue[] = [];
  if (value.availability === "analog") {
    if (value.analogBrand.trim() === "") {
      issues.push({ path: "analogBrand", message: ROW_FORM_ERROR.ANALOG_BRAND_REQUIRED });
    }
    if (toQuantity(value.analogQty) === null || value.analogUnit === "") {
      issues.push({ path: "analogQty", message: ROW_FORM_ERROR.ANALOG_PACK_REQUIRED });
    }
  }
  if (value.availability === "in" && value.bazaarRange) {
    const min = toAmount(value.bazaarMin);
    const max = toAmount(value.bazaarMax);
    if (min === null || max === null) {
      issues.push({ path: "bazaarMax", message: ROW_FORM_ERROR.BAZAAR_RANGE_REQUIRED });
    } else if (min > max) {
      issues.push({ path: "bazaarMin", message: ROW_FORM_ERROR.BAZAAR_MIN_ABOVE_MAX });
    }
    return issues;
  }
  const shelf = toAmount(value.shelfPrice);
  if (shelf === null) {
    return [...issues, { path: "shelfPrice", message: ROW_FORM_ERROR.SHELF_REQUIRED }];
  }
  const regular = toAmount(value.regularPrice);
  if (regular !== null && regular < shelf) {
    issues.push({ path: "regularPrice", message: ROW_FORM_ERROR.REGULAR_BELOW_SHELF });
  }
  const card = toAmount(value.cardPrice);
  if (card !== null && card > shelf) {
    issues.push({ path: "cardPrice", message: ROW_FORM_ERROR.CARD_ABOVE_SHELF });
  }
  return issues;
}
