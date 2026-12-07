import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { drainPhotoQueue, purgeSentPhotos } from "@/entities/photo";
import { rowKeys } from "@/entities/sku";
import { useCollectionApi } from "@/shared/api/collection";
import { PHOTO_LOCAL_KEEP_MS, SYNC_RETRY_DELAY_MS } from "@/shared/config/constants";
import { useNetworkPending } from "./use-network-pending";

/**
 * Фоновая отправка очереди фото (WA-4.04/4.05): при появлении фото в очереди и при восстановлении
 * связи. Сбой сети — повтор через `SYNC_RETRY_DELAY_MS`. Отправленное фото обновляет строки маркета,
 * чтобы миниатюра пришла с сервера.
 */
export function PhotoSync() {
  const api = useCollectionApi();
  const client = useQueryClient();
  const { pending, online } = useNetworkPending();
  const running = useRef(false);

  useEffect(() => {
    void purgeSentPhotos(PHOTO_LOCAL_KEEP_MS);
  }, []);

  useEffect(() => {
    if (pending === 0 || !online) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (running.current) return;
      running.current = true;
      try {
        const result = await drainPhotoQueue(api, (photo) => {
          void client.invalidateQueries({ queryKey: rowKeys.task(photo.taskId) });
        });
        if (result === "offline" && !cancelled)
          timer = setTimeout(() => void run(), SYNC_RETRY_DELAY_MS);
      } finally {
        running.current = false;
      }
    };
    void run();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [api, client, pending, online]);

  return null;
}
