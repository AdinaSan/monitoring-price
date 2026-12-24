import { isApiError } from "@pm/api-client";
import { z } from "zod";
import { validationDetailsSchema } from "@/shared/api";
import type { Step } from "./wizard-state";

/** Поле запроса (`details.field` или начало `details.fields[].path`) → шаг, где его заполняют. */
const FIELD_STEP: Readonly<Partial<Record<string, Step>>> = {
  name: "what",
  description: "what",
  owner_id: "what",
  kind: "what",
  composition: "what",
  sku_ids: "what",
  places: "where",
  region_id: "where",
  store_ids: "where",
  region_stores: "where",
  operator_ids: "who",
  schedule: "when",
};

/** Ошибки без имени поля в `details`. */
const CODE_STEP: Readonly<Partial<Record<string, Step>>> = {
  STORE_PAIR_REGION_MISMATCH: "where",
};

const fieldDetailsSchema = z.object({ field: z.string() });

/** Шаг, к которому относится ошибка сервера; `null` — общая ошибка (сеть, права). */
export function stepOfError(error: unknown): Step | null {
  if (!isApiError(error)) return null;
  const byCode = CODE_STEP[error.code];
  if (byCode) return byCode;
  const single = fieldDetailsSchema.safeParse(error.details);
  if (single.success) return FIELD_STEP[single.data.field] ?? null;
  const many = validationDetailsSchema.safeParse(error.details);
  const root = many.success ? many.data.fields[0]?.path.split(".")[0] : undefined;
  return root === undefined ? null : (FIELD_STEP[root] ?? null);
}
