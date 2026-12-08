import { z } from "zod";
import { digitsOnly, parseManualEan } from "@/shared/lib/barcode";

/** Ключи ошибок ручного ввода (подписи — `app.scan.*`). */
export const MANUAL_EAN_ERROR = {
  REQUIRED: "ean_required",
  INVALID: "ean_invalid",
} as const;

export type ManualEanErrorKey = (typeof MANUAL_EAN_ERROR)[keyof typeof MANUAL_EAN_ERROR];

/** Ручной ввод штрихкода: пусто — «введите», не 8/12/13 цифр или неверная контрольная — «проверьте». */
export const manualEanSchema = z.object({
  ean: z.string().superRefine((value, ctx) => {
    if (digitsOnly(value) === "") {
      ctx.addIssue({ code: "custom", message: MANUAL_EAN_ERROR.REQUIRED });
    } else if (parseManualEan(value) === null) {
      ctx.addIssue({ code: "custom", message: MANUAL_EAN_ERROR.INVALID });
    }
  }),
});

export type ManualEanValues = z.infer<typeof manualEanSchema>;

export function isManualEanError(value: string | undefined): value is ManualEanErrorKey {
  return value === MANUAL_EAN_ERROR.REQUIRED || value === MANUAL_EAN_ERROR.INVALID;
}
