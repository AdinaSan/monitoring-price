import { Dexie, type EntityTable } from "dexie";
import type { PatchRowBody } from "@/shared/api/contracts/collection";

/** Состояние фото в очереди телефона. `draft` — снято, SKU ещё не отмечены. */
export type QueuedPhotoStatus = "draft" | "pending" | "uploading" | "sent" | "failed";

/** Фото в очереди (WA-4.04/4.05): файл лежит на телефоне, пока сервер его не принял. */
export interface QueuedPhoto {
  clientPhotoId: string;
  taskId: string;
  rowIds: string[];
  takenAt: string;
  /** Сжатый JPEG; после отправки удаляется. */
  blob: Blob | null;
  status: QueuedPhotoStatus;
  attempts: number;
  createdAt: number;
}

/** Правка строки, сохранённая без связи (WA-4.05): по одной на строку — последняя. */
export interface QueuedRowChange {
  /** Ключ идемпотентности: тот же, что у PATCH этой правки. */
  key: string;
  taskId: string;
  rowId: string;
  /** Название SKU — для сообщения о конфликте без загрузки строк. */
  skuName: string;
  savedAt: string;
  change: PatchRowBody;
  createdAt: number;
}

const DB_NAME = "pm-offline";
const DB_VERSION = 2;

/** Офлайн-хранилище Mini App (IndexedDB): очередь фото и очередь правок строк. */
class OfflineDb extends Dexie {
  photos!: EntityTable<QueuedPhoto, "clientPhotoId">;
  rows!: EntityTable<QueuedRowChange, "key">;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({ photos: "clientPhotoId, taskId, status, createdAt" });
    this.version(DB_VERSION).stores({
      photos: "clientPhotoId, taskId, status, createdAt",
      rows: "key, &rowId, taskId, createdAt",
    });
  }
}

export const offlineDb = new OfflineDb();
