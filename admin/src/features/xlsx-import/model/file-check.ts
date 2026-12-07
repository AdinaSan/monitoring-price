export const MAX_IMPORT_FILE_MB = 10;
const BYTES_IN_MB = 1024 * 1024;
export const MAX_IMPORT_FILE_BYTES = MAX_IMPORT_FILE_MB * BYTES_IN_MB;
export const XLSX_EXTENSION = ".xlsx";
export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export type FileProblem = "not_xlsx" | "too_large" | "empty";

/** Проверка файла до отправки: только `.xlsx`, не пустой, до 10 МБ (то же проверит сервер). */
export function checkImportFile(file: File): FileProblem | null {
  if (!file.name.toLowerCase().endsWith(XLSX_EXTENSION)) return "not_xlsx";
  if (file.size === 0) return "empty";
  if (file.size > MAX_IMPORT_FILE_BYTES) return "too_large";
  return null;
}
