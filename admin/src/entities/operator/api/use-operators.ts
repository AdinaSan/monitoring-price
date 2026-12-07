import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminApi, type AccessEventsQuery, type OperatorsQuery } from "@/shared/api";

export const operatorKeys = {
  all: ["operators"] as const,
  list: (query: OperatorsQuery) => ["operators", "list", query] as const,
  detail: (id: string) => ["operators", "detail", id] as const,
  events: (id: string, query: AccessEventsQuery) => ["operators", "events", id, query] as const,
};

/** Операторы с фильтрами и страницей (`GET /admin/operators`, право `operators.view`). */
export function useOperatorList(query: OperatorsQuery) {
  return useQuery({
    queryKey: operatorKeys.list(query),
    queryFn: () => adminApi.listOperators(query),
    placeholderData: keepPreviousData,
  });
}

/** Карточка оператора (`GET /admin/operators/{id}`): после действий над доступом обновляется вместе со списком. */
export function useOperator(id: string) {
  return useQuery({ queryKey: operatorKeys.detail(id), queryFn: () => adminApi.getOperator(id) });
}

/** Журнал доступа оператора, новые записи первыми (`GET /admin/operators/{id}/access-events`). */
export function useOperatorAccessEvents(id: string, query: AccessEventsQuery) {
  return useQuery({
    queryKey: operatorKeys.events(id, query),
    queryFn: () => adminApi.listOperatorAccessEvents(id, query),
  });
}
