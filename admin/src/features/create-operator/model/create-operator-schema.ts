import type { TFunction } from "i18next";
import { z } from "zod";
import { isCompletePhone } from "@/entities/operator";
import { FULL_NAME_MAX_LENGTH } from "@/shared/api";

/** Схема формы «Добавить оператора»; тексты ошибок — из словаря (не хардкод). */
export function createOperatorSchema(t: TFunction) {
  return z.object({
    full_name: z
      .string()
      .trim()
      .min(1, t("operators.full_name_required"))
      .max(FULL_NAME_MAX_LENGTH, t("operators.full_name_max", { max: FULL_NAME_MAX_LENGTH })),
    phone: z.string().refine(isCompletePhone, t("operators.phone_invalid")),
    region_id: z.string().min(1, t("operators.region_required")),
  });
}

export type CreateOperatorValues = z.infer<ReturnType<typeof createOperatorSchema>>;
