import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type BasketCompetitor,
  type BasketStoresChange,
  type BasketStoresQuery,
  type BasketStoreSelection,
} from "@/shared/api";
import { basketKeys } from "./basket-keys";

/** Сети-конкуренты корзины. */
export function useBasketCompetitors(id: string) {
  return useQuery({
    queryKey: basketKeys.competitors(id),
    queryFn: () => adminApi.listBasketCompetitors(id),
  });
}

export function useAddCompetitor(id: string) {
  const client = useQueryClient();
  return useMutation<BasketCompetitor[], Error, string>({
    mutationFn: (chainId) => adminApi.addBasketCompetitor(id, chainId),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

/** Добавляет сразу несколько сетей; частичный успех тоже обновляет корзину. */
export function useAddCompetitors(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (chainIds: readonly string[]) => {
      for (const chainId of chainIds) await adminApi.addBasketCompetitor(id, chainId);
    },
    onSettled: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

export function useRemoveCompetitor(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (chainId: string) => adminApi.removeBasketCompetitor(id, chainId),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

/** Маркеты, где собирается корзина, с фильтрами по региону и сети. */
export function useBasketStores(id: string, query: BasketStoresQuery) {
  return useQuery({
    queryKey: basketKeys.stores(id, query),
    queryFn: () => adminApi.listBasketStores(id, query),
    placeholderData: keepPreviousData,
  });
}

export function useBindStores(id: string) {
  const client = useQueryClient();
  return useMutation<BasketStoresChange, Error, BasketStoreSelection>({
    mutationFn: (selection) => adminApi.bindBasketStores(id, selection),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

export function useUnbindStores(id: string) {
  const client = useQueryClient();
  return useMutation<BasketStoresChange, Error, BasketStoreSelection>({
    mutationFn: (selection) => adminApi.unbindBasketStores(id, selection),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}
