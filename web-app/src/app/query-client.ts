import { QueryClient } from "@tanstack/react-query";
import { env } from "@/shared/config/env";

/** Одна попытка повтора: при плохой связи оператору важнее быстрый отказ и офлайн-очередь (WA-4.05). */
const QUERY_RETRY_COUNT = 1;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: env.VITE_QUERY_STALE_MS,
        retry: QUERY_RETRY_COUNT,
        refetchOnWindowFocus: false,
      },
    },
  });
}
