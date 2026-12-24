import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { assignmentKeys } from "@/entities/assignment";
import { basketKeys } from "@/entities/basket";
import { dashboardKeys } from "@/entities/dashboard";
import { operatorKeys } from "@/entities/operator";
import { photoKeys } from "@/entities/photo";
import { reviewKeys } from "@/entities/review";
import { ADMIN_EVENTS_PATH } from "@/shared/api/events";
import { env } from "@/shared/config/env";
import {
  EventStream,
  SSE_INVALIDATE_DEBOUNCE_MS,
  SSE_RECONNECT_BASE_MS,
  SSE_RECONNECT_MAX_MS,
  type StreamStatus,
} from "@/shared/lib/sse";

/** Ключи кэша, которые меняются от событий заданий и строк: задания волн, назначения, волны корзин, дашборд, активность операторов, фото, «Проверка». */
const LIVE_QUERY_KEYS = [
  assignmentKeys.all,
  basketKeys.all,
  dashboardKeys.all,
  operatorKeys.all,
  photoKeys.all,
  reviewKeys.all,
] as const;

/** В dev-моке SSE нет: поток не запускается. */
const STREAM_ENABLED = !(import.meta.env.DEV && env.apiMock);

/**
 * Живые события офиса (AD-3.01): одно соединение на вкладку, события обновляют кэш TanStack Query
 * пачкой, после переподключения — полный перезапрос. Возвращает состояние для индикатора в шапке.
 */
export function useAdminEvents(): StreamStatus | null {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StreamStatus | null>(STREAM_ENABLED ? "connecting" : null);

  useEffect(() => {
    if (!STREAM_ENABLED) return undefined;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      for (const queryKey of LIVE_QUERY_KEYS) void queryClient.invalidateQueries({ queryKey });
    };
    const refreshSoon = () => {
      if (timer !== null) return;
      timer = setTimeout(() => {
        timer = null;
        refresh();
      }, SSE_INVALIDATE_DEBOUNCE_MS);
    };
    const stream = new EventStream({
      url: `${env.apiBaseUrl}${ADMIN_EVENTS_PATH}`,
      createSource: (url) => new EventSource(url, { withCredentials: true }),
      onEvent: refreshSoon,
      onReconnect: refresh,
      onStatus: setStatus,
      backoff: { baseMs: SSE_RECONNECT_BASE_MS, maxMs: SSE_RECONNECT_MAX_MS },
    });
    stream.start();
    return () => {
      stream.stop();
      if (timer !== null) clearTimeout(timer);
    };
  }, [queryClient]);

  return status;
}
