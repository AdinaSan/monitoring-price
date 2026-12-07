import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { rowKeys } from "@/entities/sku/model/row-keys";
import { taskKeys } from "@/entities/task/model/task-keys";
import { useSessionManager } from "@/entities/session";
import { APP_EVENTS_PATH, parseAppEvent } from "@/shared/api/events";
import { env } from "@/shared/config/env";
import {
  FetchEventStream,
  SSE_INVALIDATE_DEBOUNCE_MS,
  SSE_RECONNECT_BASE_MS,
  SSE_RECONNECT_MAX_MS,
} from "@/shared/lib/sse";

/** В dev-моке SSE нет: поток не запускается. */
const STREAM_ENABLED = !(import.meta.env.DEV && env.VITE_API_MOCK);

/**
 * Живые статусы оператора (WA-3.10): «Проверено офисом», возврат на доработку, занятость маркетов.
 * Событие по заданию обновляет его строки и список заданий (пачкой за `SSE_INVALIDATE_DEBOUNCE_MS`);
 * после переподключения — полный перезапрос.
 */
export function useLiveEvents(): void {
  const queryClient = useQueryClient();
  const manager = useSessionManager();

  useEffect(() => {
    if (!STREAM_ENABLED) return undefined;
    const pendingTasks = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      void queryClient.invalidateQueries({ queryKey: taskKeys.all });
      for (const taskId of pendingTasks) {
        void queryClient.invalidateQueries({ queryKey: rowKeys.task(taskId) });
      }
      pendingTasks.clear();
    };
    const stream = new FetchEventStream({
      url: `${env.VITE_API_BASE_URL}${APP_EVENTS_PATH}`,
      getToken: manager.getToken,
      refreshAuth: manager.refreshSession,
      onMessage: (message) => {
        const event = parseAppEvent(message.event, message.data);
        if (!event) return;
        pendingTasks.add(event.taskId);
        timer ??= setTimeout(flush, SSE_INVALIDATE_DEBOUNCE_MS);
      },
      onReconnect: () => void queryClient.invalidateQueries(),
      onStatus: () => undefined,
      backoff: { baseMs: SSE_RECONNECT_BASE_MS, maxMs: SSE_RECONNECT_MAX_MS },
    });
    stream.start();
    return () => {
      stream.stop();
      if (timer !== null) clearTimeout(timer);
    };
  }, [queryClient, manager]);
}
