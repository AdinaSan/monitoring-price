import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  adminApi,
  type PromoHistoryQuery,
  type WidgetFilters,
  type WidgetType,
} from "@/shared/api";

export const widgetKeys = {
  all: ["widgets"] as const,
  catalog: ["widgets", "catalog"] as const,
  data: (type: WidgetType, filters: WidgetFilters) => ["widgets", "data", type, filters] as const,
  layout: ["widgets", "layout"] as const,
  promoHistory: (query: PromoHistoryQuery) => ["widgets", "promo-history", query] as const,
};

/** Каталог виджетов (`GET /admin/widgets`): статичен — держим всю сессию. */
export function useWidgetCatalog() {
  return useQuery({
    queryKey: widgetKeys.catalog,
    queryFn: () => adminApi.getWidgetCatalog(),
    staleTime: Infinity,
  });
}

/** Данные виджета (`GET /admin/widgets/{type}`); `enabled = false` — не хватает обязательного фильтра. */
export function useWidgetData(type: WidgetType, filters: WidgetFilters, enabled = true) {
  return useQuery({
    queryKey: widgetKeys.data(type, filters),
    queryFn: () => adminApi.getWidgetData(type, filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** История промо конкурентов по SKU (`GET /admin/promo-history`, BE-7.03). */
export function usePromoHistory(query: PromoHistoryQuery) {
  return useQuery({
    queryKey: widgetKeys.promoHistory(query),
    queryFn: () => adminApi.getPromoHistory(query),
  });
}
