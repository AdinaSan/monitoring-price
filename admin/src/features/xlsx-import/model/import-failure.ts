import { isApiError } from "@pm/api-client";
import { z } from "zod";

/** Что делать с ошибкой загрузки: начать заново, показать причину файла или просто сообщение сервера. */
export type ImportFailure =
  | { kind: "restart"; code: "IMPORT_OUTDATED" | "IMPORT_EXPIRED" | "IMPORT_DISCARDED" }
  | { kind: "applied" }
  | { kind: "has_errors" }
  | { kind: "file"; reason: string | null }
  | { kind: "too_large" }
  | { kind: "other" };

const reasonSchema = z.object({ reason: z.string() });

export function classifyImportError(error: unknown): ImportFailure {
  if (!isApiError(error)) return { kind: "other" };
  switch (error.code) {
    case "IMPORT_OUTDATED":
    case "IMPORT_EXPIRED":
    case "IMPORT_DISCARDED":
      return { kind: "restart", code: error.code };
    case "IMPORT_ALREADY_APPLIED":
      return { kind: "applied" };
    case "IMPORT_HAS_ERRORS":
      return { kind: "has_errors" };
    case "PAYLOAD_TOO_LARGE":
      return { kind: "too_large" };
    case "IMPORT_FILE_INVALID": {
      const details = reasonSchema.safeParse(error.details);
      return { kind: "file", reason: details.success ? details.data.reason : null };
    }
    default:
      return { kind: "other" };
  }
}

/** Причины отказа в файле, для которых в словаре есть отдельный текст (`xlsx_import.reason_<…>`). */
export const FILE_REASONS = [
  "file_missing",
  "unsupported_format",
  "file_empty",
  "file_corrupted",
  "archive_too_large",
  "too_many_rows",
  "missing_columns",
  "duplicate_columns",
  "no_data_rows",
] as const;
export type FileReason = (typeof FILE_REASONS)[number];

export function isFileReason(value: string | null): value is FileReason {
  return FILE_REASONS.some((item) => item === value);
}
