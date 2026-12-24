import { isApiError } from "@pm/api-client";
import type { TFunction } from "i18next";
import { z } from "zod";
import { validationDetailsSchema } from "@/shared/api";
import type { StoreFormValues } from "./competitor-form";

type StoreField = keyof StoreFormValues;
export type CompetitorFieldPath = "name" | `stores.${number}.${StoreField}`;
export interface CompetitorFieldError {
  path: CompetitorFieldPath;
  message: string;
}

const STORE_PATH = /^stores\.(\d+)\.(city_id|name|address|our_store_id)$/;
const storeFieldSchema = z.enum(["city_id", "name", "address", "our_store_id"]);
/** Номер маркета в запросе и справочник, запись которого не подошла. */
const storeDetailsSchema = z.object({
  store_index: z.number().int(),
  entity: z.string().optional(),
});
const OUR_STORE_ENTITY = "our_store";

function fromPath(path: string): CompetitorFieldPath | null {
  if (path === "name") return path;
  const [, index, field] = STORE_PATH.exec(path) ?? [];
  const parsed = storeFieldSchema.safeParse(field);
  return parsed.success ? `stores.${Number(index)}.${parsed.data}` : null;
}

/**
 * Ошибка сохранения → ошибки полей формы. Пустой список — к полю не привязать,
 * показываем сообщение сервера над формой.
 */
export function competitorFieldErrors(error: unknown, t: TFunction): CompetitorFieldError[] {
  if (!isApiError(error)) return [];
  if (error.code === "LOCATION_NAME_TAKEN") {
    return [{ path: "name", message: t("competitors.err_name_taken") }];
  }
  if (error.code === "VALIDATION_FAILED") {
    const details = validationDetailsSchema.safeParse(error.details);
    return (details.success ? details.data.fields : []).flatMap((issue) => {
      const path = fromPath(issue.path);
      return path ? [{ path, message: t("competitors.err_invalid") }] : [];
    });
  }
  const details = storeDetailsSchema.safeParse(error.details);
  if (!details.success) return [];
  const { store_index: index, entity } = details.data;
  if (error.code === "STORE_PAIR_REGION_MISMATCH") {
    return [{ path: `stores.${index}.our_store_id`, message: t("competitors.err_pair_region") }];
  }
  if (error.code === "LOCATION_ARCHIVED" && entity !== OUR_STORE_ENTITY) {
    return [{ path: `stores.${index}.city_id`, message: t("competitors.err_city_archived") }];
  }
  return [];
}
