import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type Basket,
  type BasketsQuery,
  type CreateBasketRequest,
  type PutBasketScheduleRequest,
  type UpdateBasketRequest,
} from "@/shared/api";
import { basketKeys } from "./basket-keys";

/** Список корзин (`GET /admin/baskets`). */
export function useBaskets(query: BasketsQuery) {
  return useQuery({
    queryKey: basketKeys.list(query),
    queryFn: () => adminApi.listBaskets(query),
    placeholderData: keepPreviousData,
  });
}

/** Карточка корзины (`GET /admin/baskets/{id}`). */
export function useBasket(id: string) {
  return useQuery({ queryKey: basketKeys.one(id), queryFn: () => adminApi.getBasket(id) });
}

/** Когда будет следующая волна и что ей мешает (`GET …/next-wave`). */
export function useNextWave(id: string) {
  return useQuery({ queryKey: basketKeys.nextWave(id), queryFn: () => adminApi.getNextWave(id) });
}

/** Следующие волны корзин списка одним запросом (`GET /admin/waves/next`) — вместо запроса на каждую строку. */
export function useNextWaves(ids: readonly string[]) {
  return useQuery({
    queryKey: basketKeys.nextWaves(ids),
    queryFn: () => adminApi.listNextWaves(ids),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  });
}

/** Сотрудники офиса для поля «Ответственный» (`GET /admin/baskets/owner-candidates`, `settings.manage`). */
export function useBasketOwners(enabled: boolean) {
  return useQuery({
    queryKey: basketKeys.owners,
    queryFn: () => adminApi.listBasketOwnerCandidates(),
    enabled,
  });
}

function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: basketKeys.all });
}

export function useCreateBasket() {
  const invalidate = useInvalidate();
  return useMutation<Basket, Error, CreateBasketRequest>({
    mutationFn: (body) => adminApi.createBasket(body),
    onSuccess: invalidate,
  });
}

export function useUpdateBasket(id: string) {
  const invalidate = useInvalidate();
  return useMutation<Basket, Error, UpdateBasketRequest>({
    mutationFn: (body) => adminApi.updateBasket(id, body),
    onSuccess: invalidate,
  });
}

export function useSetBasketArchived() {
  const invalidate = useInvalidate();
  return useMutation<Basket, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveBasket(id) : adminApi.restoreBasket(id),
    onSuccess: invalidate,
  });
}

export function useSaveSchedule(id: string) {
  const invalidate = useInvalidate();
  return useMutation<Basket, Error, PutBasketScheduleRequest>({
    mutationFn: (body) => adminApi.putBasketSchedule(id, body),
    onSuccess: invalidate,
  });
}
