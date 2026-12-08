import { z } from "zod";
import { isCanonicalEan } from "@/shared/lib/barcode";

/**
 * Сканер штрихкода Mini App (этап 2, WA-7.01/7.02). Эндпоинтов ещё нет в OpenAPI бэкенда, поэтому
 * контракт описан здесь схемами zod (ими же проверяются ответы) и в `web-app/docs/scan-contract.md`.
 * Когда бэкенд опубликует эндпоинты, типы перейдут на сгенерированный клиент, схемы останутся проверкой.
 */

/** Итог скана: `in_basket` — SKU корзины; `analog` — код раньше привязан как аналог SKU корзины; `not_found` — неизвестен. */
export const SCAN_RESULTS = ["in_basket", "analog", "not_found"] as const;
export type ScanResultKind = (typeof SCAN_RESULTS)[number];

/** Штрихкод в канонической форме: EAN-8 или EAN-13 (UPC-A с ведущим нулём) с верной контрольной цифрой. */
export const eanSchema = z.string().refine(isCanonicalEan);

const rowId = z.string().min(1);
const packUnit = z.enum(["g", "kg", "ml", "l", "pcs"]);

/** Что известно об аналоге с этим штрихкодом: из последней строки, где его сохранили как аналог. */
export const scanAnalogSchema = z.object({
  brand: z.string().nullable(),
  description: z.string().nullable(),
  /** Фасовка аналога в единицах `pack_unit`. */
  pack_qty: z.number().positive().nullable(),
  pack_unit: packUnit.nullable(),
});
export type ScanAnalog = z.infer<typeof scanAnalogSchema>;

/** `GET /api/v1/app/tasks/{task_id}/scan/{ean}` → 200. Неизвестный код — не 404, а `not_found`. */
export const scanResultSchema = z.discriminatedUnion("result", [
  z.object({ result: z.literal("in_basket"), ean: eanSchema, row_id: rowId, analog: z.null() }),
  z.object({
    result: z.literal("analog"),
    ean: eanSchema,
    row_id: rowId,
    analog: scanAnalogSchema.nullable(),
  }),
  z.object({ result: z.literal("not_found"), ean: eanSchema, row_id: z.null(), analog: z.null() }),
]);
export type ScanResult = z.infer<typeof scanResultSchema>;

/** `POST /api/v1/app/tasks/{task_id}/scan/{ean}/analog`: запомнить код как аналог SKU этой строки. */
export const linkAnalogBodySchema = z.object({ row_id: rowId });
export type LinkAnalogBody = z.infer<typeof linkAnalogBodySchema>;

export const linkAnalogResponseSchema = z.object({ row_id: rowId });
export type LinkAnalogResponse = z.infer<typeof linkAnalogResponseSchema>;

/** Коды `details.fields[].code` у 422 `VALIDATION_FAILED` сканера. */
export const SCAN_FIELD_ERROR = {
  /** `ean`: не 8/13 цифр или неверная контрольная цифра. */
  EAN_INVALID: "ean_invalid",
  /** `row_id`: строки нет в этом задании. */
  ROW_NOT_IN_TASK: "row_not_in_task",
  /** `ean`: код — штрихкод SKU самой корзины, аналогом его не привязать. */
  EAN_IN_BASKET: "ean_in_basket",
} as const;
