import { ApiError } from "@pm/api-client";
import type { CollectionApi } from "@/shared/api/collection";
import { offlineDb, type QueuedPhoto } from "@/shared/lib/offline-db";

/** Ответы сервера, после которых повтор бессмысленен (данные неверны или маркет не наш). */
const FINAL_STATUSES: ReadonlySet<number> = new Set([400, 403, 404, 409, 413, 422]);

export type DrainResult = "done" | "offline";

async function nextPending(): Promise<QueuedPhoto | undefined> {
  const items = await offlineDb.photos
    .where("status")
    .anyOf("pending", "uploading")
    .sortBy("createdAt");
  return items[0];
}

function isFinal(error: unknown): boolean {
  return error instanceof ApiError && FINAL_STATUSES.has(error.status);
}

/**
 * Отправка очереди фото по одному, старые первыми (WA-4.04/4.05). Отправленное фото остаётся на
 * телефоне для «Фото визита» и удаляется через `PHOTO_LOCAL_KEEP_MS` (`purgeSentPhotos`). Повтор безопасен: сервер узнаёт
 * фото по `client_photo_id`. Сбой сети или 5xx — фото остаётся в очереди, отправка ждёт следующего
 * раза; отказ по данным — `failed` (фото видно в списке, оператор может переснять).
 */
export async function drainPhotoQueue(
  api: CollectionApi,
  onSent: (photo: QueuedPhoto) => void,
): Promise<DrainResult> {
  // Каждый раз берём самое старое неотправленное: фото, снятые во время отправки, тоже уйдут.
  for (;;) {
    const photo = await nextPending();
    if (photo === undefined) return "done";
    if (photo.blob === null) {
      await offlineDb.photos.update(photo.clientPhotoId, { status: "sent" });
      continue;
    }
    await offlineDb.photos.update(photo.clientPhotoId, { status: "uploading" });
    try {
      await api.uploadPhoto({
        clientPhotoId: photo.clientPhotoId,
        rowIds: photo.rowIds,
        takenAt: photo.takenAt,
        file: photo.blob,
      });
      await offlineDb.photos.update(photo.clientPhotoId, { status: "sent" });
      onSent(photo);
    } catch (error) {
      const attempts = photo.attempts + 1;
      if (isFinal(error)) {
        await offlineDb.photos.update(photo.clientPhotoId, { status: "failed", attempts });
        continue;
      }
      await offlineDb.photos.update(photo.clientPhotoId, { status: "pending", attempts });
      return "offline";
    }
  }
}
