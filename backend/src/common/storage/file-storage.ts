/**
 * Хранилище файлов (фото ценников, выгрузки): сейчас локальный диск, позже S3 — меняется
 * только реализация. Ключ — относительный путь без `..` (проверяет реализация).
 */
export abstract class FileStorage {
  abstract put(key: string, data: Buffer): Promise<void>;
  /** `null` — файла нет (удалён по сроку хранения или не записан). */
  abstract get(key: string): Promise<Buffer | null>;
  abstract delete(key: string): Promise<void>;
}
