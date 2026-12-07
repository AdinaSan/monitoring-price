import { ApiError } from "@pm/api-client";
import type { AppRow, SyncRowResult } from "../../contracts/collection";

type Base = Pick<SyncRowResult, "key" | "row_id" | "marked" | "error">;

/** Итог неудачной правки в моке синхронизации: конфликт версии или офиса, иначе отказ. */
export function syncFailure(base: Base, error: unknown, current: () => AppRow): SyncRowResult {
  if (!(error instanceof ApiError)) throw error;
  if (error.code === "ROW_VERSION_CONFLICT" || error.code === "ROW_LOCKED_BY_OFFICE") {
    return {
      ...base,
      status: "conflict",
      conflict_reason: error.code === "ROW_LOCKED_BY_OFFICE" ? "office_checked" : "row_changed",
      row: current(),
    };
  }
  return {
    ...base,
    status: "rejected",
    conflict_reason: null,
    row: null,
    error: {
      code: error.code,
      message_ru: error.messageRu,
      message_uz: error.messageUz,
      message_en: error.messageEn,
      details: null,
    },
  };
}
