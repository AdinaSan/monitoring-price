import { useLiveQuery } from "@/shared/lib/offline-db";
import { countUnsent, getQueuedPhoto, rowUnsentPhotos, taskPhotos } from "./photo-queue";

/** Фото визита по маркету из очереди телефона (обновляется само). */
export function useTaskPhotos(taskId: string) {
  return useLiveQuery(() => taskPhotos(taskId), [taskId]);
}

/** «Не отправлено: N» — фото, которые ещё на телефоне. */
export function useUnsentPhotoCount(): number {
  return useLiveQuery(countUnsent, []) ?? 0;
}

/** Одно фото из очереди (экран «Что видно на фото?»); `undefined` — ещё читается или удалено. */
export function useQueuedPhoto(clientPhotoId: string) {
  return useLiveQuery(() => getQueuedPhoto(clientPhotoId), [clientPhotoId]);
}

/** Неотправленные фото строки (карточка SKU). */
export function useRowUnsentPhotos(rowId: string) {
  return useLiveQuery(() => rowUnsentPhotos(rowId), [rowId]) ?? [];
}
