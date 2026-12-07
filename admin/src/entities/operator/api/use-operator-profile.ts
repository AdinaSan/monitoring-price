import { useQuery } from "@tanstack/react-query";
import { adminApi, type OperatorMarketsQuery, type OperatorStatsQuery } from "@/shared/api";

export const profileKeys = {
  markets: (id: string, query: OperatorMarketsQuery) =>
    ["operators", "markets", id, query] as const,
  stats: (id: string, query: OperatorStatsQuery) => ["operators", "stats", id, query] as const,
  calendar: (id: string, month: string) => ["operators", "calendar", id, month] as const,
};

/** «Маркеты за волну» и текущий маркет (`GET /admin/operators/{id}/markets`). */
export function useOperatorMarkets(id: string, query: OperatorMarketsQuery = {}) {
  return useQuery({
    queryKey: profileKeys.markets(id, query),
    queryFn: () => adminApi.getOperatorMarkets(id, query),
  });
}

/** Статистика за период (`GET /admin/operators/{id}/stats`). */
export function useOperatorStats(id: string, query: OperatorStatsQuery) {
  return useQuery({
    queryKey: profileKeys.stats(id, query),
    queryFn: () => adminApi.getOperatorStats(id, query),
  });
}

/** Календарь визитов месяца `YYYY-MM` (`GET /admin/operators/{id}/calendar`). */
export function useOperatorCalendar(id: string, month: string) {
  return useQuery({
    queryKey: profileKeys.calendar(id, month),
    queryFn: () => adminApi.getOperatorCalendar(id, month),
  });
}
