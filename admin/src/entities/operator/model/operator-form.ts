import type { TFunction } from "i18next";
import { z } from "zod";
import { FULL_NAME_MAX_LENGTH, type CreateOperatorRequest } from "@/shared/api";
import { isCompletePhone, toE164 } from "./phone";

/** Схема формы оператора (создание и изменение); тексты ошибок — из словаря. */
export function operatorFormSchema(t: TFunction) {
  return z
    .object({
      full_name: z
        .string()
        .trim()
        .min(1, t("operators.full_name_required"))
        .max(FULL_NAME_MAX_LENGTH, t("operators.full_name_max", { max: FULL_NAME_MAX_LENGTH })),
      phone: z.string().refine(isCompletePhone, t("operators.phone_invalid")),
      region_ids: z.array(z.string()),
      all_regions: z.boolean(),
    })
    .superRefine((value, context) => {
      if (!value.all_regions && value.region_ids.length === 0) {
        context.addIssue({
          code: "custom",
          path: ["region_ids"],
          message: t("staff.regions_required"),
        });
      }
    });
}

export type OperatorFormValues = z.infer<ReturnType<typeof operatorFormSchema>>;

/** Поля оператора — общие для создания и изменения. */
export type OperatorFormBody = Required<Omit<CreateOperatorRequest, "restore_archived">>;

/** Значения формы → тело запроса создания или изменения. */
export function operatorFormBody(values: OperatorFormValues): OperatorFormBody {
  return {
    full_name: values.full_name.trim(),
    phone: toE164(values.phone),
    all_regions: values.all_regions,
    region_ids: values.all_regions ? [] : values.region_ids,
  };
}
