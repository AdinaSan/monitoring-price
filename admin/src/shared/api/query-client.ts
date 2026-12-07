import { QueryClient } from "@tanstack/react-query";

/** Сколько данные считаются свежими, мс. */
const QUERY_STALE_TIME_MS = 30_000;
/** Число повторов неудачного запроса. */
const QUERY_RETRY_COUNT = 1;

/** Единый клиент TanStack Query админки. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: QUERY_STALE_TIME_MS,
      retry: QUERY_RETRY_COUNT,
      refetchOnWindowFocus: false,
    },
  },
});
