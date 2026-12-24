import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  useQueries,
} from "@tanstack/react-query";
import {
  adminApi,
  type CreateStoreRequest,
  type SetStoreRoleRequest,
  type StoreDetail,
  type StoresQuery,
  type UpdateStoreRequest,
} from "@/shared/api";
import { locationKeys } from "./location-keys";

/** Маркеты конкурентов с фильтрами (`GET /admin/stores`). */
export function useStores(query: StoresQuery) {
  return useQuery({
    queryKey: locationKeys.stores(query),
    queryFn: () => adminApi.listStores(query),
    placeholderData: keepPreviousData,
  });
}

/** Маркеты нескольких регионов (регионы оператора): по запросу на регион, одним списком. */
export function useStoresOfRegions(regionIds: readonly string[], pageSize: number) {
  return useQueries({
    queries: regionIds.map((regionId) => {
      const query: StoresQuery = { region_id: regionId, page_size: pageSize };
      return { queryKey: locationKeys.stores(query), queryFn: () => adminApi.listStores(query) };
    }),
    combine: (results) => ({
      items: results.flatMap((result) => result.data?.items ?? []),
      isLoaded: results.every((result) => result.isSuccess),
    }),
  });
}

/** Карточка маркета: привязанные корзины и пара с нашим магазином. */
export function useStore(id: string | null) {
  return useQuery({
    queryKey: locationKeys.store(id ?? ""),
    queryFn: () => adminApi.getStore(id ?? ""),
    enabled: id !== null,
  });
}

function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: locationKeys.all });
}

export function useCreateStore() {
  const invalidate = useInvalidate();
  return useMutation<StoreDetail, Error, CreateStoreRequest>({
    mutationFn: (body) => adminApi.createStore(body),
    onSuccess: invalidate,
  });
}

export function useUpdateStore() {
  const invalidate = useInvalidate();
  return useMutation<StoreDetail, Error, { id: string; body: UpdateStoreRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateStore(id, body),
    onSuccess: invalidate,
  });
}

export function useSetStoreArchived() {
  const invalidate = useInvalidate();
  return useMutation<StoreDetail, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveStore(id) : adminApi.restoreStore(id),
    onSuccess: invalidate,
  });
}

/** Привязать нашего магазина к маркету (`ourStoreId`) или снять пару (`null`). */
export function useSetStorePair() {
  const invalidate = useInvalidate();
  return useMutation<StoreDetail, Error, { id: string; ourStoreId: string | null }>({
    mutationFn: ({ id, ourStoreId }) =>
      ourStoreId === null ? adminApi.unpairStore(id) : adminApi.pairStore(id, ourStoreId),
    onSuccess: invalidate,
  });
}

/** Роль маркета в сети и регионе; новый основной вытесняет прежнего, поэтому обновляются все списки маркетов. */
export function useSetStoreRole() {
  const invalidate = useInvalidate();
  return useMutation<StoreDetail, Error, { id: string; body: SetStoreRoleRequest }>({
    mutationFn: ({ id, body }) => adminApi.setStoreRole(id, body),
    onSuccess: invalidate,
  });
}
