import { offlineDb, useLiveQuery } from "@/shared/lib/offline-db";
import { useOnline } from "@/shared/lib/network";

/** Сколько фото ждут отправки и есть ли связь — повод запустить отправку. */
export function useNetworkPending(): { pending: number; online: boolean } {
  const pending =
    useLiveQuery(() => offlineDb.photos.where("status").equals("pending").count(), []) ?? 0;
  return { pending, online: useOnline() };
}
