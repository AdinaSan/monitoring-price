import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type BasketIndexesQuery,
  type CategoryReportQuery,
  type ContributionsQuery,
  type HistoryWavesQuery,
  type IndexReportQuery,
  type IndexTrendQuery,
  type MarketMedianQuery,
} from "@/shared/api";

/** Все запросы «Индексов» под одним ключом: загрузка или удаление прошлой волны обновляет всё. */
export const indexKeys = {
  all: ["indexes"] as const,
  baskets: (query: BasketIndexesQuery) => ["indexes", "baskets", query] as const,
  report: (query: IndexReportQuery) => ["indexes", "report", query] as const,
  categories: (query: CategoryReportQuery) => ["indexes", "categories", query] as const,
  trend: (query: IndexTrendQuery) => ["indexes", "trend", query] as const,
  contributions: (query: ContributionsQuery) => ["indexes", "contributions", query] as const,
  median: (query: MarketMedianQuery) => ["indexes", "median", query] as const,
  history: (query: HistoryWavesQuery) => ["indexes", "history", query] as const,
};

/** PI по конкурентам и корзинам недели (`GET /admin/indexes/baskets`). */
export function useBasketIndexes(query: BasketIndexesQuery) {
  return useQuery({
    queryKey: indexKeys.baskets(query),
    queryFn: () => adminApi.getBasketIndexes(query),
    placeholderData: keepPreviousData,
  });
}

/** PI волны в разрезе (`GET /admin/indexes`); `null` — волна не выбрана. */
export function useIndexReport(query: IndexReportQuery | null) {
  return useQuery({
    queryKey: indexKeys.report(query ?? { wave_id: "" }),
    queryFn: () => adminApi.getIndexReport(query ?? { wave_id: "" }),
    enabled: query !== null,
    placeholderData: keepPreviousData,
  });
}

/** Отчёт «категория / КМ × конкурент» (`GET /admin/indexes/report`). */
export function useCategoryReport(query: CategoryReportQuery | null) {
  return useQuery({
    queryKey: indexKeys.categories(query ?? { wave_id: "" }),
    queryFn: () => adminApi.getCategoryReport(query ?? { wave_id: "" }),
    enabled: query !== null,
    placeholderData: keepPreviousData,
  });
}

/** Тренд PI корзины по волнам (`GET /admin/indexes/trend`). */
export function useIndexTrend(query: IndexTrendQuery | null) {
  return useQuery({
    queryKey: indexKeys.trend(query ?? { basket_id: "" }),
    queryFn: () => adminApi.getIndexTrend(query ?? { basket_id: "" }),
    enabled: query !== null,
    placeholderData: keepPreviousData,
  });
}

/** SKU с наибольшим вкладом в PI (`GET /admin/indexes/contributions`). */
export function useIndexContributions(query: ContributionsQuery | null) {
  return useQuery({
    queryKey: indexKeys.contributions(query ?? { wave_id: "" }),
    queryFn: () => adminApi.getIndexContributions(query ?? { wave_id: "" }),
    enabled: query !== null,
    placeholderData: keepPreviousData,
  });
}

/** Медиана рынка по SKU (`GET /admin/indexes/market-median`). */
export function useMarketMedian(query: MarketMedianQuery | null) {
  return useQuery({
    queryKey: indexKeys.median(query ?? { wave_id: "" }),
    queryFn: () => adminApi.getMarketMedian(query ?? { wave_id: "" }),
    enabled: query !== null,
    placeholderData: keepPreviousData,
  });
}

/** Загруженные прошлые волны (`GET /admin/history-waves`). */
export function useHistoryWaves(query: HistoryWavesQuery) {
  return useQuery({
    queryKey: indexKeys.history(query),
    queryFn: () => adminApi.listHistoryWaves(query),
  });
}

/** Удаление прошлой волны: индексы и тренды пересчитываются без неё. */
export function useDeleteHistoryWave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.deleteHistoryWave(id),
    onSuccess: () => client.invalidateQueries({ queryKey: indexKeys.all }),
  });
}

/** Пересчёт официального PI волны (право `review.approve`). */
export function useRecalculatePi() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (waveId: string) => adminApi.recalculatePi(waveId),
    onSuccess: () => client.invalidateQueries({ queryKey: indexKeys.all }),
  });
}
