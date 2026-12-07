import { importFileInvalidError, payloadTooLargeError } from "./basket-errors";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const EMPTY_MARK = "empty";

/** Проверки файла как на бэкенде: размер до 10 МБ, только .xlsx; имя с «empty» — файл без данных. */
export function assertFile(file: File): void {
  if (file.size > MAX_FILE_BYTES) throw payloadTooLargeError();
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    throw importFileInvalidError("unsupported_format");
  }
  if (file.name.toLowerCase().includes(EMPTY_MARK)) throw importFileInvalidError("no_data_rows");
}
