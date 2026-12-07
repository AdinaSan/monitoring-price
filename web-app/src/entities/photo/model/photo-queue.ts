import { offlineDb, type QueuedPhoto } from "@/shared/lib/offline-db";
import { createIdempotencyKey } from "@/shared/lib/idempotency";

/** Новое фото в очереди: снято, SKU ещё не отмечены (`draft`). Возвращает его id на телефоне. */
export async function addDraftPhoto(input: {
  taskId: string;
  blob: Blob;
  rowIds: readonly string[];
}): Promise<string> {
  const clientPhotoId = createIdempotencyKey();
  await offlineDb.photos.add({
    clientPhotoId,
    taskId: input.taskId,
    rowIds: [...input.rowIds],
    takenAt: new Date().toISOString(),
    blob: input.blob,
    status: "draft",
    attempts: 0,
    createdAt: Date.now(),
  });
  return clientPhotoId;
}

/** «Загрузить»: SKU отмечены — фото уходит в очередь отправки. */
export async function queuePhoto(clientPhotoId: string, rowIds: readonly string[]): Promise<void> {
  await offlineDb.photos.update(clientPhotoId, { rowIds: [...rowIds], status: "pending" });
}

/** «Переснять»: черновик удаляется. */
export async function discardPhoto(clientPhotoId: string): Promise<void> {
  await offlineDb.photos.delete(clientPhotoId);
}

export function getQueuedPhoto(clientPhotoId: string): Promise<QueuedPhoto | undefined> {
  return offlineDb.photos.get(clientPhotoId);
}

/** Фото визита по маркету, новые сверху (черновики не показываем). */
export async function taskPhotos(taskId: string): Promise<QueuedPhoto[]> {
  const items = await offlineDb.photos.where("taskId").equals(taskId).sortBy("createdAt");
  return items.filter((item) => item.status !== "draft").reverse();
}

/** Сколько фото ждут отправки (для «Не отправлено: N»). */
export function countUnsent(): Promise<number> {
  return offlineDb.photos.where("status").anyOf("pending", "uploading", "failed").count();
}

/** Фото маркета, которые ещё в пути (без `failed`: их отправка уже не ждёт). */
export function countTaskSending(taskId: string): Promise<number> {
  return offlineDb.photos
    .where("taskId")
    .equals(taskId)
    .filter((photo) => photo.status === "pending" || photo.status === "uploading")
    .count();
}

/** Удаляет с телефона отправленные фото старше `keepMs` (место в IndexedDB ограничено). */
export async function purgeSentPhotos(keepMs: number): Promise<number> {
  const before = Date.now() - keepMs;
  return offlineDb.photos
    .where("status")
    .equals("sent")
    .and((photo) => photo.createdAt < before)
    .delete();
}

/** Фото строки, которые ещё не дошли до сервера (миниатюры в карточке до отправки). */
export async function rowUnsentPhotos(rowId: string): Promise<QueuedPhoto[]> {
  const items = await offlineDb.photos
    .where("status")
    .anyOf("pending", "uploading", "failed")
    .sortBy("createdAt");
  return items.filter((photo) => photo.rowIds.includes(rowId));
}
