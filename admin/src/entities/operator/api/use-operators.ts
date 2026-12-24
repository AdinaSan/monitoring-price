import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminApi, type AccessEventsQuery, type Operator, type OperatorsQuery } from "@/shared/api";

export const operatorKeys = {
  all: ["operators"] as const,
  list: (query: OperatorsQuery) => ["operators", "list", query] as const,
  assignable: (regionId: string | undefined) =>
    ["operators", "assignable", regionId ?? "all"] as const,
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

/** Кого можно назначить: работающие и приглашённые (отключённые и архивные маркеты не получают). */
const ASSIGNABLE_STATUS = "active,invited";
const ASSIGNABLE_PAGE_SIZE = 100;

async function loadAssignable(regionId: string | undefined): Promise<Operator[]> {
  const found: Operator[] = [];
  let pages = 1;
  for (let page = 1; page <= pages; page += 1) {
    const result = await adminApi.listOperators({
      status: ASSIGNABLE_STATUS,
      page,
      page_size: ASSIGNABLE_PAGE_SIZE,
      ...(regionId === undefined ? {} : { region_id: regionId }),
    });
    found.push(...result.items);
    pages = Math.ceil(result.meta.total / ASSIGNABLE_PAGE_SIZE);
  }
  return found;
}

/** Все операторы, которых можно назначить (в регионе или везде), — для выбора в формах. */
export function useAssignableOperators(regionId?: string, enabled = true) {
  return useQuery({
    queryKey: operatorKeys.assignable(regionId),
    queryFn: () => loadAssignable(regionId),
    enabled,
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
