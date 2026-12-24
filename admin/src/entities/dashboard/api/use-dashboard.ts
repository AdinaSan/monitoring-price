import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { operatorKeys } from "@/entities/operator";
import {
  adminApi,
  type DashboardAttentionQuery,
  type DashboardLiveQuery,
  type DashboardNowQuery,
  type DashboardQuery,
} from "@/shared/api";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  summary: (query: DashboardQuery) => ["dashboard", "summary", query] as const,
  matrix: (query: DashboardQuery) => ["dashboard", "matrix", query] as const,
  attention: (query: DashboardAttentionQuery) => ["dashboard", "attention", query] as const,
  now: (query: DashboardNowQuery) => ["dashboard", "now", query] as const,
  live: (query: DashboardLiveQuery) => ["dashboard", "live", query] as const,
};

/** Как часто перечитывается «Сейчас в маркетах»: кольца таймера идут от времени сервера. */
const LIVE_REFETCH_MS = 30_000;

/**
 * «Что нужно сделать сегодня» (`GET /admin/dashboard/now`): счётчики плиток и идущие сборы. При каждом
 * открытии дашборда числа перечитываются: из «Проверки» сюда возвращаются после решений по маркетам.
 */
export function useDashboardNow(query: DashboardNowQuery) {
  return useQuery({
    queryKey: dashboardKeys.now(query),
    queryFn: () => adminApi.getDashboardNow(query),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  });
}

/** Ход недели волн (`GET /admin/dashboard`, право `dashboard.view`); `wave: null` — волн ещё нет. */
export function useDashboard(query: DashboardQuery) {
  return useQuery({
    queryKey: dashboardKeys.summary(query),
    queryFn: () => adminApi.getDashboard(query),
    placeholderData: keepPreviousData,
  });
}

/** Матрица «маркет × корзина» (`GET /admin/dashboard/matrix`). */
export function useDashboardMatrix(query: DashboardQuery) {
  return useQuery({
    queryKey: dashboardKeys.matrix(query),
    queryFn: () => adminApi.getDashboardMatrix(query),
    placeholderData: keepPreviousData,
  });
}

/** «Требуют внимания» (`GET /admin/dashboard/attention`). */
export function useDashboardAttention(query: DashboardAttentionQuery) {
  return useQuery({
    queryKey: dashboardKeys.attention(query),
    queryFn: () => adminApi.getDashboardAttention(query),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  });
}

/** «Сейчас в маркетах» (`GET /admin/dashboard/live`): перечитывается раз в полминуты и по SSE. */
export function useDashboardLive(query: DashboardLiveQuery) {
  return useQuery({
    queryKey: dashboardKeys.live(query),
    queryFn: () => adminApi.getDashboardLive(query),
    refetchInterval: LIVE_REFETCH_MS,
  });
}

/** «Снять блокировку» (`POST /admin/tasks/{id}/unlock`, `operators.manage`): обновляет дашборд и список операторов. */
export function useUnlockTask() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => adminApi.unlockTask(taskId),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: dashboardKeys.all }),
        client.invalidateQueries({ queryKey: operatorKeys.all }),
      ]);
    },
  });
}
